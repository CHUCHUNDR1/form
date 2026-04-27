import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { User } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { UserDto } from './dto/user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

type UserSearchField =
  | 'fullname'
  | 'birthday'
  | 'phone'
  | 'passportNumber'
  | 'inn'
  | 'snils'
  | 'sps'
  | 'email';

const allowedSearchFields: UserSearchField[] = [
  'fullname',
  'birthday',
  'phone',
  'passportNumber',
  'inn',
  'snils',
  'sps',
  'email',
];

type UniqueUserFields = Partial<
  Pick<UserDto, 'email' | 'phone' | 'passportNumber'>
>;

@Injectable()
export class UserService {
  constructor(private prisma: PrismaService) {}

  private buildSearchFilter(value: string) {
    return {
      contains: value,
      mode: 'insensitive' as const,
    };
  }

  private async findConflictingUser(
    uniqueFields: UniqueUserFields,
    excludeId?: string,
  ) {
    const orConditions: Array<
      Pick<User, 'email'> | Pick<User, 'phone'> | Pick<User, 'passportNumber'>
    > = [];

    if (uniqueFields.email) {
      orConditions.push({ email: uniqueFields.email });
    }

    if (uniqueFields.phone) {
      orConditions.push({ phone: uniqueFields.phone });
    }

    if (uniqueFields.passportNumber) {
      orConditions.push({ passportNumber: uniqueFields.passportNumber });
    }

    if (orConditions.length === 0) {
      return null;
    }

    return this.prisma.user.findFirst({
      where: {
        OR: orConditions,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
    });
  }

  private getConflictMessage(
    existingUser: Pick<User, 'email' | 'phone' | 'passportNumber'>,
    uniqueFields: UniqueUserFields,
  ) {
    if (uniqueFields.email && existingUser.email === uniqueFields.email) {
      return 'Пользователь с указанной почтой уже существует';
    }

    if (uniqueFields.phone && existingUser.phone === uniqueFields.phone) {
      return 'Пользователь с указанным телефоном уже существует';
    }

    if (
      uniqueFields.passportNumber &&
      existingUser.passportNumber === uniqueFields.passportNumber
    ) {
      return 'Пользователь с указанным номером паспорта уже существует';
    }

    return 'Пользователь с указанными данными уже существует';
  }

  async register(dto: UserDto) {
    const data = dto;

    const existingUser = await this.findConflictingUser({
      email: data.email,
      phone: data.phone,
      passportNumber: data.passportNumber,
    });

    if (existingUser) {
      throw new ConflictException(this.getConflictMessage(existingUser, data));
    }

    const user = await this.prisma.user.create({
      data,
    });

    return user;
  }

  async findAll() {
    return await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async search(query: Record<string, unknown>) {
    const legacyField = typeof query.field === 'string' ? query.field : '';
    const legacyValue = typeof query.value === 'string' ? query.value : '';

    // Backward compatibility: ?field=...&value=...
    if (legacyField || legacyValue) {
      if (!legacyField || !legacyValue) {
        throw new BadRequestException('Параметры field и value обязательны');
      }

      return await this.findByField(legacyField, legacyValue);
    }

    const where: Record<
      string,
      {
        contains: string;
        mode: 'insensitive';
      }
    > = {};

    for (const field of allowedSearchFields) {
      const raw = query[field];
      if (typeof raw !== 'string') continue;
      const value = raw.trim();
      if (!value) continue;
      where[field] = this.buildSearchFilter(value);
    }

    if (Object.keys(where).length === 0) {
      throw new BadRequestException(
        `Укажите хотя бы один параметр для поиска: ${allowedSearchFields.join(', ')}`,
      );
    }

    return await this.prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByField(field: string, value: string) {
    if (!field || !value) {
      throw new BadRequestException('Параметры field и value обязательны');
    }

    if (!allowedSearchFields.includes(field as UserSearchField)) {
      throw new BadRequestException(
        `Поле для поиска должно быть одним из: ${allowedSearchFields.join(', ')}`,
      );
    }

    return await this.prisma.user.findMany({
      where: {
        [field]: this.buildSearchFilter(value),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(id: string, dto: UpdateUserDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!existingUser) {
      throw new NotFoundException('Пользователь не найден');
    }

    const data = dto;

    const conflictUser = await this.findConflictingUser(
      {
        email:
          typeof data.email === 'string' && data.email !== existingUser.email
            ? data.email
            : undefined,
        phone:
          typeof data.phone === 'string' && data.phone !== existingUser.phone
            ? data.phone
            : undefined,
        passportNumber:
          typeof data.passportNumber === 'string' &&
          data.passportNumber !== existingUser.passportNumber
            ? data.passportNumber
            : undefined,
      },
      id,
    );

    if (conflictUser) {
      throw new ConflictException(
        this.getConflictMessage(conflictUser, {
          email: data.email,
          phone: data.phone,
          passportNumber: data.passportNumber,
        }),
      );
    }

    return await this.prisma.user.update({
      where: { id },
      data,
    });
  }

  async remove(id: string) {
    const existingUser = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!existingUser) {
      throw new NotFoundException('Пользователь не найден');
    }

    await this.prisma.user.delete({
      where: { id },
    });

    return {
      deleted: true,
      id,
    };
  }
}
