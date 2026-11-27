import { PublicMenuController } from './public-menu.controller';
import { AuthModule } from '../auth/auth.module';
import { Module } from '@nestjs/common';
import { MenusService } from './menus.service';
import { MenusController } from './menus.controller';

@Module({
  imports: [AuthModule],
  controllers: [MenusController, PublicMenuController],
  providers: [MenusService],
  exports: [MenusService],
})
export class MenusModule {}
