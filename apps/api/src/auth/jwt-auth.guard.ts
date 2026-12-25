import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedUser } from '../common/types';
import { SupabaseRepositoryService } from '../database/supabase-repository.service';
import { SupabaseService } from '../database/supabase.service';
import { IS_PUBLIC_KEY } from './roles.decorator';

export interface RequestWithUser {
  headers: Record<string, string | undefined>;
  ip?: string;
  rawBody?: string;
  user?: AuthenticatedUser;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly supabase: SupabaseService,
    private readonly repo: SupabaseRepositoryService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      if (isPublic) return true;
      throw new UnauthorizedException('Missing or invalid Bearer authentication token.');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const claims = await this.supabase.verifySupabaseJwt(token);
    if (!claims) {
      if (isPublic) return true;
      throw new UnauthorizedException('Authentication token is invalid or expired.');
    }

    // Load authoritative profile & role directly from Supabase PostgreSQL (NEVER trust client role)
    const profile = await this.repo.findProfileByAuthUserId(claims.sub);
    if (!profile) {
      throw new UnauthorizedException('User account no longer exists.');
    }

    if (profile.accountStatus === 'suspended') {
      throw new ForbiddenException('This account has been suspended by an administrator.');
    }

    if (profile.phoneNumber && !profile.phoneVerified) {
      throw new ForbiddenException(
        'Phone verification is required before accessing protected resources.'
      );
    }

    req.user = {
      id: profile.id,
      authUserId: claims.sub,
      email: profile.email,
      phoneNumber: profile.phoneNumber ?? null,
      phoneVerified: Boolean(profile.phoneVerified),
      fullName: profile.fullName,
      username: profile.username,
      role: profile.roleSlug,
      sessionId: claims.session_id,
      countryCode: profile.countryCode,
      accountStatus: profile.accountStatus,
    };

    return true;
  }
}
