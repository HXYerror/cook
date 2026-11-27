import { IsEmail, IsString, Matches } from 'class-validator';
export class CalendarShareDto { @IsEmail() email: string; }
export class MoveEntryDto { @IsString() @Matches(/^\d{4}-\d{2}-\d{2}$/) date: string; }
