import { Controller, Get, Param } from '@nestjs/common';
import { MenusService } from './menus.service';

@Controller('public-menu')
export class PublicMenuController {
  constructor(private readonly menus: MenusService) {}
  @Get(':token')
  read(@Param('token') token: string) { return this.menus.readPublic(token); }
}
