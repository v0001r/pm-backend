import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthService } from '../auth.service';

interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  type: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly authService: AuthService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('jwt.accessSecret'),
    });
  }

  async validate(payload: JwtPayload) {
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Invalid access token');
    }

    const user = await this.authService.validateUserById(payload.sub);
    return sanitizeRequestUser(user);
  }
}

function sanitizeRequestUser(user: {
  _id: { toString(): string };
  email: string;
  role: string;
  name: string;
  customerId?: { toString(): string } | null;
  mustChangePassword?: boolean;
}) {
  return {
    id: user._id.toString(),
    email: user.email,
    role: user.role,
    name: user.name,
    customerId: user.customerId?.toString(),
    mustChangePassword: user.mustChangePassword ?? false,
  };
}
