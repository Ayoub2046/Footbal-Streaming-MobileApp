import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { Public } from '../auth/roles.decorator';
import { SupabaseRepositoryService } from '../database/supabase-repository.service';

@Controller('sports')
export class SportsController {
  constructor(private readonly repo: SupabaseRepositoryService) {}

  @Public()
  @Get('matches')
  async listMatches(
    @Query('sport') sport?: string,
    @Query('status') status?: string
  ) {
    const items = await this.repo.listSportsMatches({ sport, status });

    return {
      total: items.length,
      broadcastRightsNotice:
        'Sports scores and statistics do not automatically confer video broadcast rights. Video streams require an authorized licensed channel.',
      items,
    };
  }

  @Public()
  @Get('matches/:id')
  async getMatch(@Param('id') id: string) {
    const match = await this.repo.getSportsMatchById(id);
    if (!match) {
      throw new NotFoundException(`Sports match "${id}" not found.`);
    }
    return match;
  }
}
