import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RoleSlug } from '../common/types';
import { RequestWithUser } from './jwt-auth.guard';
import { ROLES_KEY } from './roles.decorator';

function expandRoleAliases(role: RoleSlug): RoleSlug[] {
  if (role === 'support') return ['support', 'support_agent'];
  if (role === 'support_agent') return ['support_agent', 'support'];
  if (role === 'user') return ['user', 'customer'];
  if (role === 'customer') return ['customer', 'user'];
  return [role];
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<RoleSlug[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const user = req.user;

    if (!user) {
      throw new ForbiddenException('Authentication required for this resource.');
    }

    if (user.role === 'super_admin') {
      return true;
    }

    const userEffectiveRoles = expandRoleAliases(user.role);
    if (!requiredRoles.some((r) => userEffectiveRoles.includes(r))) {
      throw new ForbiddenException(
        `Role "${user.role}" is not permitted to access this administrative endpoint.`
      );
    }

    return true;
  }
}
