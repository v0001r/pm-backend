import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Request } from 'express';
import { comparePassword, hashPassword } from '../common/helpers/password.helper';
import { generateSecureToken, hashToken } from '../common/helpers/token.helper';
import { sanitizeUser } from '../common/helpers/user.helper';
import { AccountStatus, Role } from '../common/enums';
import { Customer, CustomerDocument } from '../customers/schemas/customer.schema';
import { StaffInvitationService } from '../users/services/staff-invitation.service';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  ResetPasswordDto,
} from './dto/auth.dto';
import { PasswordResetToken, PasswordResetTokenDocument } from './schemas/password-reset-token.schema';
import { RefreshToken, RefreshTokenDocument } from './schemas/refresh-token.schema';
import { User, UserDocument } from '../users/schemas/user.schema';

interface TokenPayload {
  sub: string;
  email: string;
  role: string;
  type: 'access' | 'refresh';
  family?: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Customer.name) private readonly customerModel: Model<CustomerDocument>,
    @InjectModel(RefreshToken.name)
    private readonly refreshTokenModel: Model<RefreshTokenDocument>,
    @InjectModel(PasswordResetToken.name)
    private readonly passwordResetModel: Model<PasswordResetTokenDocument>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly staffInvitationService: StaffInvitationService,
  ) {}

  async login(dto: LoginDto, req: Request) {
    const user = await this.userModel
      .findOne({ email: dto.email.toLowerCase().trim(), isDeleted: false })
      .select('+password')
      .exec();

    if (!user) {
      throw new UnauthorizedException('Invalid email address or password');
    }

    const passwordValid = await comparePassword(dto.password, user.password);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email address or password');
    }

    if (user.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException('This account is not active. Contact your administrator.');
    }

    if (user.loginEnabled === false) {
      throw new ForbiddenException('Login is disabled for this account. Contact your administrator.');
    }

    if (user.role === Role.CLIENT && user.customerId) {
      const customer = await this.customerModel.findById(user.customerId).exec();
      if (!customer || customer.isDeleted || customer.status !== AccountStatus.ACTIVE) {
        throw new ForbiddenException('Your organization account is not active. Contact your administrator.');
      }
    }

    if (user.mustChangePassword) {
      const tokens = await this.issueTokenPair(user, req);
      return {
        user: sanitizeUser(user),
        mustChangePassword: true,
        ...tokens,
      };
    }

    user.lastLogin = new Date();
    await user.save();

    const tokens = await this.issueTokenPair(user, req);
    return {
      user: sanitizeUser(user),
      ...tokens,
    };
  }

  async refresh(dto: RefreshTokenDto, req: Request) {
    let payload: TokenPayload;

    try {
      payload = await this.jwtService.verifyAsync<TokenPayload>(dto.refreshToken, {
        secret: this.configService.getOrThrow<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (payload.type !== 'refresh' || !payload.family) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenHash = hashToken(dto.refreshToken);
    const stored = await this.refreshTokenModel.findOne({ tokenHash, isRevoked: false }).exec();

    if (!stored || stored.expiresAt < new Date()) {
      await this.revokeTokenFamily(payload.family);
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.userModel
      .findOne({ _id: payload.sub, isDeleted: false })
      .exec();

    if (!user || user.status !== AccountStatus.ACTIVE) {
      await this.revokeTokenFamily(payload.family);
      throw new UnauthorizedException('Account is no longer active');
    }

    stored.isRevoked = true;
    await stored.save();

    const tokens = await this.issueTokenPair(user, req, payload.family);
    return {
      user: sanitizeUser(user),
      ...tokens,
    };
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      try {
        const payload = await this.jwtService.verifyAsync<TokenPayload>(refreshToken, {
          secret: this.configService.getOrThrow<string>('jwt.refreshSecret'),
        });
        if (payload.family) {
          await this.revokeTokenFamily(payload.family);
        }
      } catch {
        await this.refreshTokenModel.updateMany(
          { userId, isRevoked: false },
          { isRevoked: true },
        );
      }
    } else {
      await this.refreshTokenModel.updateMany(
        { userId, isRevoked: false },
        { isRevoked: true },
      );
    }

    return { message: 'Logged out successfully' };
  }

  async getProfile(userId: string) {
    const user = await this.findActiveUserById(userId);
    return sanitizeUser(user);
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.userModel.findOne({ email, isDeleted: false }).exec();

    if (!user) {
      throw new NotFoundException('No account found with this email address.');
    }

    const rawToken = generateSecureToken();
    const expiresAt = new Date(
      Date.now() +
        this.configService.get<number>('passwordReset.expiresInMinutes', 30) * 60 * 1000,
    );

    await this.passwordResetModel.updateMany(
      { userId: user._id, usedAt: null },
      { usedAt: new Date() },
    );

    await this.passwordResetModel.create({
      userId: user._id,
      tokenHash: hashToken(rawToken),
      expiresAt,
    });

    const frontendUrl = this.configService.get<string>('passwordReset.frontendUrl');
    const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}`;

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[password-reset] ${user.email}: ${resetUrl}`);
    }

    return {
      message: 'A password reset link has been sent to your email address.',
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = hashToken(dto.token);
    const resetRecord = await this.passwordResetModel
      .findOne({ tokenHash, usedAt: null, expiresAt: { $gt: new Date() } })
      .exec();

    if (!resetRecord) {
      throw new UnauthorizedException('Invalid or expired reset token');
    }

    const user = await this.userModel
      .findOne({ _id: resetRecord.userId, isDeleted: false })
      .select('+password')
      .exec();

    if (!user) {
      throw new UnauthorizedException('Invalid or expired reset token');
    }

    user.password = await hashPassword(dto.password);
    await user.save();

    resetRecord.usedAt = new Date();
    await resetRecord.save();

    await this.refreshTokenModel.updateMany(
      { userId: user._id, isRevoked: false },
      { isRevoked: true },
    );

    return { message: 'Password reset successfully' };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.userModel
      .findOne({ _id: userId, isDeleted: false })
      .select('+password')
      .exec();

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const valid = await comparePassword(dto.currentPassword, user.password);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    user.password = await hashPassword(dto.newPassword);
    user.mustChangePassword = false;
    user.passwordChangedAt = new Date();
    if (!user.firstLoginCompleted) {
      user.firstLoginCompleted = true;
    }
    await user.save();

    if (user.role === Role.ADMIN || user.role === Role.STAFF) {
      await this.staffInvitationService.markInvitationAccepted(userId);
    }

    await this.refreshTokenModel.updateMany(
      { userId: user._id, isRevoked: false },
      { isRevoked: true },
    );

    return { message: 'Password changed successfully' };
  }

  async validateUserById(userId: string) {
    return this.findActiveUserById(userId);
  }

  private async findActiveUserById(userId: string) {
    const user = await this.userModel.findOne({ _id: userId, isDeleted: false }).exec();
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    if (user.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException('Account is not active');
    }
    return user;
  }

  private async issueTokenPair(user: UserDocument, req: Request, existingFamily?: string) {
    const family = existingFamily ?? generateSecureToken(16);
    const accessExpiresIn = this.configService.getOrThrow<string>('jwt.accessExpiresIn');
    const refreshExpiresIn = this.configService.getOrThrow<string>('jwt.refreshExpiresIn');

    const accessToken = await this.jwtService.signAsync(
      {
        sub: user._id.toString(),
        email: user.email,
        role: user.role,
        type: 'access',
      } satisfies TokenPayload,
      {
        secret: this.configService.getOrThrow<string>('jwt.accessSecret'),
        expiresIn: accessExpiresIn as `${number}${'s' | 'm' | 'h' | 'd'}`,
      },
    );

    const refreshToken = await this.jwtService.signAsync(
      {
        sub: user._id.toString(),
        email: user.email,
        role: user.role,
        type: 'refresh',
        family,
      } satisfies TokenPayload,
      {
        secret: this.configService.getOrThrow<string>('jwt.refreshSecret'),
        expiresIn: refreshExpiresIn as `${number}${'s' | 'm' | 'h' | 'd'}`,
      },
    );

    const refreshMs = this.parseExpiryToMs(refreshExpiresIn);
    await this.refreshTokenModel.create({
      userId: user._id,
      tokenHash: hashToken(refreshToken),
      family,
      expiresAt: new Date(Date.now() + refreshMs),
      userAgent: req.headers['user-agent'] ?? '',
      ipAddress: req.ip ?? '',
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.parseExpiryToMs(accessExpiresIn) / 1000,
    };
  }

  private async revokeTokenFamily(family: string) {
    await this.refreshTokenModel.updateMany({ family }, { isRevoked: true });
  }

  private parseExpiryToMs(expiry: string): number {
    const match = expiry.match(/^(\d+)([smhd])$/);
    if (!match) return 15 * 60 * 1000;

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 's':
        return value * 1000;
      case 'm':
        return value * 60 * 1000;
      case 'h':
        return value * 60 * 60 * 1000;
      case 'd':
        return value * 24 * 60 * 60 * 1000;
      default:
        return 15 * 60 * 1000;
    }
  }
}
