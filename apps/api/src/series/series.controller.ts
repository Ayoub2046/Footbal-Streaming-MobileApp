import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { Public } from '../auth/roles.decorator';
import { DataStoreService } from '../database/data-store.service';

@Controller('series')
export class SeriesController {
  constructor(private readonly store: DataStoreService) {}

  @Public()
  @Get()
  listSeries(@Query('tier') tier?: string, @Query('genre') genre?: string) {
    const items = this.store.series.filter((s) => {
      if (!s.published) return false;
      if (tier && s.accessTier !== tier.toUpperCase()) return false;
      if (genre && !s.genres.some((g) => g.toLowerCase() === genre.toLowerCase())) {
        return false;
      }
      return true;
    });
    return { total: items.length, items };
  }

  @Public()
  @Get(':id')
  getSeries(@Param('id') id: string) {
    const item = this.store.series.find((s) => s.id === id && s.published);
    if (!item) {
      throw new NotFoundException(`Series "${id}" not found.`);
    }
    return item;
  }
}
