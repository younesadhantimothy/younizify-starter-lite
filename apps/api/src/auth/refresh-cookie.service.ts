import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { AppConfig } from '../config/app-config.service';
import { AppRequest } from '../common/request';
import { IssuedTokens } from './session.service';

export const REFRESH_COOKIE = 'yz_refresh';
/** Only sent to auth endpoints, never to the rest of the API. */
export const REFRESH_COOKIE_PATH = '/api/auth';

@Injectable()
export class RefreshCookie {
  constructor(private readonly config: AppConfig) {}

  read(req: AppRequest): string | undefined {
    const value = req.cookies?.[REFRESH_COOKIE];
    return typeof value === 'string' && value.length < 200 ? value : undefined;
  }

  set(res: Response, tokens: IssuedTokens) {
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
      httpOnly: true,
      secure: this.config.isProduction,
      sameSite: 'lax',
      path: REFRESH_COOKIE_PATH,
      expires: tokens.refreshExpiresAt,
    });
  }

  clear(res: Response) {
    res.clearCookie(REFRESH_COOKIE, { path: REFRESH_COOKIE_PATH });
  }
}
