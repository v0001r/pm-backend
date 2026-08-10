import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TICKET_CATEGORY_NAMES } from '../common/constants/ticket-categories';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { Category, CategoryDocument } from './schemas/category.schema';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category.name) private readonly categoryModel: Model<CategoryDocument>,
  ) {}

  create(dto: CreateCategoryDto) {
    if (!TICKET_CATEGORY_NAMES.includes(dto.name as (typeof TICKET_CATEGORY_NAMES)[number])) {
      throw new BadRequestException(
        `Only predefined ticket categories are allowed: ${TICKET_CATEGORY_NAMES.join(', ')}`,
      );
    }
    return this.categoryModel.create(dto);
  }

  findAll() {
    return this.categoryModel
      .find({ name: { $in: TICKET_CATEGORY_NAMES } })
      .sort({ name: 1 })
      .exec();
  }

  async findOne(id: string) {
    const category = await this.categoryModel.findById(id).exec();
    if (!category) {
      throw new NotFoundException(`Category ${id} not found`);
    }
    return category;
  }

  async update(id: string, dto: UpdateCategoryDto) {
    const category = await this.categoryModel
      .findByIdAndUpdate(id, dto, { new: true, runValidators: true })
      .exec();
    if (!category) {
      throw new NotFoundException(`Category ${id} not found`);
    }
    return category;
  }

  async remove(id: string) {
    const category = await this.categoryModel.findByIdAndDelete(id).exec();
    if (!category) {
      throw new NotFoundException(`Category ${id} not found`);
    }
    return category;
  }
}
