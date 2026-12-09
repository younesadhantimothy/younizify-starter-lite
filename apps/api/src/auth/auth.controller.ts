import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { AuthResponse, AuthUser } from '@younizify/shared';
import { AppRequest, RequestUser } from '../common/request';
import { AuthResult, AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import {
  ChangePasswordDto,
  EmailDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  TokenDto,
} from './dto/auth.dto';
import { RefreshCookie } from './refresh-cookie.service';
import { ClientInfo, SessionService } from './session.service';

const AUTH_LIMIT = { default: { limit: 10, ttl: 60_000 } };

export function clientInfo(req: AppRequest): ClientInfo {
  return { userAgent: req.headers['user-agent'], ipAddress: req.ip };
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly cookie: RefreshCookie,
  ) {}

  @Public()
  @Throttle(AUTH_LIMIT)
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.respond(await this.auth.register(dto, clientInfo(req)), res);
  }

  @Public()
  @Throttle(AUTH_LIMIT)
  @HttpCode(200)
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.respond(await this.auth.login(dto, clientInfo(req)), res);
  }

  /** Swaps the refresh cookie for a new access token (and rotates the cookie). */
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('refresh')
  async refresh(
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const token = this.cookie.read(req);
    if (!token) throw new UnauthorizedException();
    try {
      return this.respond(await this.auth.refresh(token, clientInfo(req)), res) as AuthResponse;
    } catch (err) {
      this.cookie.clear(res);
      throw err;
    }
  }

  @Public()
  @HttpCode(204)
  @Post('logout')
  async logout(@Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    const token = this.cookie.read(req);
    const sessionId = token?.split('.')[0];
    if (sessionId && /^[0-9a-f-]{36}$/i.test(sessionId)) await this.sessions.revoke(sessionId);
    this.cookie.clear(res);
  }

  @ApiBearerAuth()
  @ApiOkResponse({ description: 'The signed-in user with their organizations and roles' })
  @Get('me')
  me(@CurrentUser() user: RequestUser): Promise<AuthUser> {
    return this.auth.getAuthUser(user.id);
  }

  @Public()
  @Throttle(AUTH_LIMIT)
  @HttpCode(204)
  @Post('verify-email')
  async verifyEmail(@Body() dto: TokenDto) {
    await this.auth.verifyEmail(dto.token);
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(204)
  @Post('resend-verification')
  async resendVerification(@Body() dto: EmailDto) {
    await this.auth.resendVerification(dto.email);
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(204)
  @Post('forgot-password')
  async forgotPassword(@Body() dto: EmailDto) {
    await this.auth.forgotPassword(dto.email);
  }

  @Public()
  @Throttle(AUTH_LIMIT)
  @HttpCode(204)
  @Post('reset-password')
  async resetPassword(@Body() dto: ResetPasswordDto, @Res({ passthrough: true }) res: Response) {
    await this.auth.resetPassword(dto);
    this.cookie.clear(res);
  }

  @ApiBearerAuth()
  @Throttle(AUTH_LIMIT)
  @HttpCode(204)
  @Post('change-password')
  async changePassword(@CurrentUser() user: RequestUser, @Body() dto: ChangePasswordDto) {
    await this.auth.changePassword(user.id, user.sessionId, dto);
  }

  @ApiBearerAuth()
  @Get('sessions')
  async listSessions(@CurrentUser() user: RequestUser) {
    const sessions = await this.sessions.list(user.id);
    return sessions.map((s) => ({ ...s, current: s.id === user.sessionId }));
  }

  @ApiBearerAuth()
  @HttpCode(204)
  @Delete('sessions/:sessionId')
  async revokeSession(
    @CurrentUser() user: RequestUser,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    await this.sessions.revoke(sessionId, user.id);
  }

  @ApiBearerAuth()
  @HttpCode(204)
  @Post('sessions/revoke-others')
  async revokeOtherSessions(@CurrentUser() user: RequestUser) {
    await this.sessions.revokeAll(user.id, user.sessionId);
  }

  private respond(
    result: AuthResult,
    res: Response,
  ): AuthResponse | { verificationRequired: true; email: string } {
    if (result.kind === 'verification-required') {
      return { verificationRequired: true, email: result.email };
    }
    this.cookie.set(res, result.tokens);
    return {
      accessToken: result.tokens.accessToken,
      expiresIn: result.tokens.expiresIn,
      user: result.user,
    };
  }
}
