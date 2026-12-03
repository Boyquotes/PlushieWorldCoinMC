import { Controller, Get } from '@nestjs/common';
import { CategoriesService, type Category } from './categories.service.js';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  getAll(): Promise<Category[]> {
    return this.categories.getAll();
  }
}
