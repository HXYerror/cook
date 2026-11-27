import { IsIn, IsString, Length } from 'class-validator';

export class ProfileDto {
  @IsString()
  @Length(1, 50)
  username: string;
}

export class SettingsDto {
  @IsIn(['monday', 'sunday'])
  weekStart: 'monday' | 'sunday';
}
