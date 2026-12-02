import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import type { Chart, ChartList } from './chart.js';
import { ChartsService } from './charts.service.js';

@Controller('charts')
export class ChartsController {
  constructor(private readonly charts: ChartsService) {}

  /** Those there are with the plan in use. */
  @Get()
  getList(): ChartList {
    return this.charts.list;
  }

  @Get(':coinId/:period')
  getChart(@Param('coinId', ParseIntPipe) coinId: number, @Param('period') period: string): Promise<Chart> {
    return this.charts.getChart(coinId, period);
  }
}
