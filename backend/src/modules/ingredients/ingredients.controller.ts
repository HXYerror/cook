import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, NotFoundException, Param, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsString, MaxLength, Matches } from 'class-validator';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { AgentOrJwtGuard } from '../auth/guards/agent-or-jwt.guard';
import { AgentAccess } from '../auth/agent-access';

class IngredientNameDto {
  @IsString()
  @MaxLength(120)
  @Matches(/\S/u)
  name: string;
}

const fields = { id: true, name: true } as const;

@ApiTags('食材库')
@ApiBearerAuth('JWT-auth')
@UseGuards(AgentOrJwtGuard)
@Controller('ingredients')
export class IngredientsController {
  constructor(private readonly prisma: PrismaService) {}

  @AgentAccess('read')
  @Get()
  list(@Request() req: { user: { id: string } }) {
    return this.prisma.libraryIngredient.findMany({ where: { ownerId: req.user.id }, orderBy: { nameKey: 'asc' }, select: fields });
  }

  @AgentAccess('write')
  @Post()
  async add(@Request() req: { user: { id: string } }, @Body() dto: IngredientNameDto) {
    try { return await this.prisma.libraryIngredient.create({ data: { ...this.normalize(dto), ownerId: req.user.id }, select: fields }); }
    catch (error) { this.handleError(error); }
  }

  @AgentAccess('write')
  @Patch(':id')
  async rename(@Request() req: { user: { id: string } }, @Param('id') id: string, @Body() dto: IngredientNameDto) {
    try { return await this.prisma.libraryIngredient.update({ where: { id, ownerId: req.user.id }, data: this.normalize(dto), select: fields }); }
    catch (error) { this.handleError(error); }
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Request() req: { user: { id: string } }, @Param('id') id: string) {
    const result = await this.prisma.libraryIngredient.deleteMany({ where: { id, ownerId: req.user.id } });
    if (!result.count) throw new NotFoundException('食材不存在');
  }

  private normalize(dto: IngredientNameDto) {
    const name = dto.name.trim().replace(/\s+/gu, ' ');
    const nameKey = name.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
    if (!nameKey || nameKey.includes('\0')) throw new BadRequestException('请输入有效的食材名称');
    return { name, nameKey };
  }

  private handleError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') throw new ConflictException('食材库里已经有这个名称');
      if (error.code === 'P2025') throw new NotFoundException('食材不存在');
    }
    throw error;
  }
}
