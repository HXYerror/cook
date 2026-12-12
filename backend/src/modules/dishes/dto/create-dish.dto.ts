import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsString, IsOptional, IsArray, IsObject, Matches, MaxLength, ValidateIf, ValidateNested } from 'class-validator';

export class MethodIngredientDto {
  @IsString()
  @MaxLength(120)
  @Matches(/^[^\0]*\S[^\0]*$/u)
  name: string;

  @IsString()
  @MaxLength(120)
  quantity: string;
}

export class AlternativeMethodDto {
  @IsString()
  @MaxLength(80)
  @Matches(/^[^\0]*\S[^\0]*$/u)
  name: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => MethodIngredientDto)
  ingredients: MethodIngredientDto[];

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Matches(/^[^\0]*\S[^\0]*$/u, { each: true })
  @MaxLength(4000, { each: true })
  steps: string[];
}

export class CreateDishDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(80)
  @Matches(/^[^\0]*\S[^\0]*$/u)
  defaultMethodName?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(19)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => AlternativeMethodDto)
  alternativeMethods?: AlternativeMethodDto[];

  @IsOptional()
  @Matches(/^\/api\/v1\/uploads\/image\/[a-zA-Z0-9_-]+\/[a-f0-9-]{36}\.(jpg|png|gif|webp)$/)
  coverImageUrl?: string | null;

  @ApiProperty({
    description: '菜品名称',
    example: '麻婆豆腐',
  })
  @IsString()
  @MaxLength(120)
  name: string;

  @ApiProperty({
    description: '菜品描述',
    example: '一道经典的川菜，以其麻、辣、鲜、香、烫、嫩、酥的特点而闻名。',
    required: false,
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: '配料列表',
    example: [
      { name: '豆腐', quantity: '1块' },
      { name: '牛肉末', quantity: '50g' },
      { name: '豆瓣酱', quantity: '2汤匙' },
    ],
  })
  @IsArray()
  ingredients: Array<{ name: string; quantity: string }>;

  @ApiProperty({
    description: '制作步骤列表',
    example: [
      '豆腐切块，放入沸水中焯烫后捞出沥干。',
      '热锅冷油，下牛肉末炒散至变色。',
      '加入豆瓣酱、豆豉、姜蒜末炒出红油。',
    ],
  })
  @IsArray()
  steps: string[];

  @ApiProperty({
    description: '菜品来源信息',
    example: {
      type: 'RESTAURANT_REPLICA',
      restaurantName: '陈麻婆豆腐老店',
    },
  })
  @IsObject()
  source: {
    type: 'HOME_MADE' | 'RESTAURANT_REPLICA' | 'FROM_FRIEND' | 'FAMILY_RECIPE' | 'ONLINE_TUTORIAL' | 'SELF_CREATED';
    restaurantName?: string;
    friendName?: string;
    recipeUrl?: string;
    notes?: string;
  };
}
