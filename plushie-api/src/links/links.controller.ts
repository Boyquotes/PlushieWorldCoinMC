import { Controller, Get, Param } from '@nestjs/common';
import type { Link } from './link.js';
import { LinksService } from './links.service.js';

@Controller('links')
export class LinksController {
  constructor(private readonly links: LinksService) {}

  @Get(':coin')
  getLinks(@Param('coin') coin: string): Promise<Link[]> {
    return this.links.getLinks(coin);
  }
}
