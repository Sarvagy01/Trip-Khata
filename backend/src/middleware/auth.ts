import type { NextFunction, Request, Response } from 'express';
import { verifyAccessToken, type AccessTokenPayload } from '../lib/auth.js';
import { ForbiddenError, NotFoundError, UnauthorizedError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

export interface AuthenticatedRequest extends Request {
  user?: AccessTokenPayload;
}

export function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new UnauthorizedError('Missing or invalid Authorization header'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(new UnauthorizedError('Missing access token'));
    return;
  }

  try {
    req.user = verifyAccessToken(token);
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired access token'));
  }
}

export async function requireTripMember(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user?.sub;
    const tripId = String(req.params.tripId || '');
    if (!userId) {
      next(new UnauthorizedError());
      return;
    }

    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      select: {
        id: true,
        ownerId: true,
        members: {
          where: { userId },
          select: { id: true },
        },
      },
    });

    if (!trip) {
      next(new NotFoundError('Trip not found'));
      return;
    }

    if (trip.ownerId !== userId && trip.members.length === 0) {
      next(new ForbiddenError('You are not a member of this trip'));
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}

export async function requireTripOwner(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user?.sub;
    const tripId = String(req.params.tripId || '');
    if (!userId) {
      next(new UnauthorizedError());
      return;
    }

    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      select: { id: true, ownerId: true },
    });

    if (!trip) {
      next(new NotFoundError('Trip not found'));
      return;
    }

    if (trip.ownerId !== userId) {
      next(new ForbiddenError('Only the trip owner can perform this action'));
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}
