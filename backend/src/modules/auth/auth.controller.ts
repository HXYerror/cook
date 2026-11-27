import { ProfileDto, SettingsDto } from './dto/profile.dto';
import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterResponseDto } from './dto/register-response.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@ApiTags('认证')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // TODO: Task 0.3 - 认证与授权模块 - POST /auth/register 接口
  @Post('register')
  @ApiOperation({
    summary: '用户注册',
    description: '创建一个新用户账户',
  })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({
    status: 201,
    description: '注册成功',
    type: RegisterResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: '请求参数错误',
  })
  @ApiResponse({
    status: 409,
    description: '邮箱已存在',
  })
  async register(@Body() registerDto: RegisterDto): Promise<RegisterResponseDto> {
    return this.authService.register(registerDto);
  }

  // TODO: Task 0.3 - 认证与授权模块 - POST /auth/login 接口
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '用户登录',
    description: '用户使用邮箱和密码登录，获取用于后续请求的 JWT',
  })
  @ApiBody({ type: LoginDto })
  @ApiResponse({
    status: 200,
    description: '登录成功',
    type: LoginResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: '凭据无效',
  })
  async login(@Body() loginDto: LoginDto): Promise<LoginResponseDto> {
    return this.authService.login(loginDto);
  }

  // TODO: Task 0.3 - 认证与授权模块 - GET /auth/me 接口
  @Post('profile')
  @UseGuards(JwtAuthGuard)
  updateProfile(@Request() req, @Body() dto: ProfileDto) {
    return this.authService.updateAccount(req.user.id, { username: dto.username });
  }

  @Post('settings')
  @UseGuards(JwtAuthGuard)
  updateSettings(@Request() req, @Body() dto: SettingsDto) {
    return this.authService.updateAccount(req.user.id, { settings: { weekStart: dto.weekStart } });
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: '获取当前用户信息',
    description: '获取当前已认证用户的基础信息',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        email: { type: 'string' },
        username: { type: 'string' },
        createdAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  async getMe(@Request() req) {
    return req.user;
  }
}
