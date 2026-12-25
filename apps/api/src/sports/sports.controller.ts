import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { Public } from '../auth/roles.decorator';
import { DataStoreService } from '../database/data-store.service';

@Controller('sports')
export class SportsController {
  constructor(private readonly store: DataStoreService) {}

  @Public()
  @Get('matches')
  listMatches(
    @Query('sport') sport?: string,
    @Query('status') status?: string
  ) {
    const items = this.store.sportsMatches.filter((m) => {
      if (sport && m.sport.toLowerCase() !== sport.toLowerCase()) return false;
      if (status && m.status !== status.toUpperCase()) return false;
      return true;
    });

    return {
      total: items.length,
      broadcastRightsNotice:
        'Sports scores and statistics do not automatically confer video broadcast rights. Video streams require an authorized licensed channel.',
      items,
    };
  }

  @Public()
  @Get('matches/:id')
  getMatch(@Param('id') id: string) {
    const match = this.store.sportsMatches.find((m) => m.id === id);
    if (!match) {
      throw new NotFoundException(`Sports match "${id}" not found.`);
    }
    return match;
  }
}
