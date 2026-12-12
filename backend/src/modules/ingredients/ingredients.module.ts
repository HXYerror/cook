import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { IngredientsController } from './ingredients.controller';

@Module({ imports: [AuthModule], controllers: [IngredientsController] })
export class IngredientsModule {}
