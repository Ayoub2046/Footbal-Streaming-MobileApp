import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { verifyJwt } from '../common/crypto.util';
import { AuthenticatedUser } from '../common/types';
import { DataStoreService } from '../database/data-store.service';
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
    private readonly store: DataStoreService
  ) {}

  canActivate(context: ExecutionContext): boolean {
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
    const payload = verifyJwt(token);
    if (!payload) {
      if (isPublic) return true;
      throw new UnauthorizedException('Authentication token is invalid or expired.');
    }

    // Check server-side session revocation if sid is attached
    if (payload.sid) {
      const session = this.store.sessions.find((s) => s.id === payload.sid);
      if (session && (session.revokedAt || Date.parse(session.expiresAt) < Date.now())) {
        throw new UnauthorizedException('Session has been revoked or expired. Please sign in again.');
      }
    }

    const profile = this.store.profiles.find((p) => p.id === payload.sub);
    if (!profile) {
      throw new UnauthorizedException('User account no longer exists.');
    }

    if (profile.accountStatus === 'suspended') {
      throw new ForbiddenException('This account has been suspended by an administrator.');
    }

    req.user = {
      id: profile.id,
      email: profile.email,
      fullName: profile.fullName,
      username: profile.username,
      role: profile.roleSlug,
      sessionId: payload.sid,
      countryCode: profile.countryCode,
      accountStatus: profile.accountStatus,
    };

    return true;
  }
}
