import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Op, type Transaction } from 'sequelize';
import { sequelize } from '../../config/database.js';
import type { ApprovalEmailRecipient } from '../../config/email.js';
import {
  assertEmailDomainCanReceiveMail,
  EmailDomainValidationError,
} from '../../utils/emailDomain.js';
import { Especialidad } from '../especialidades/Especialidad.model.js';
import { Convocatoria } from '../editorial/Convocatoria.model.js';
import { Notificacion } from '../notificaciones/Notificacion.model.js';
import { isRoleName, type RoleName } from '../auth/auth.dto.js';
import { Rol } from './Rol.model.js';
import { Usuario } from './Usuario.model.js';

export interface UsuarioDTO {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  profile_image: string | null;
  dni: string;
  role: RoleName;
  is_author: boolean;
  is_guest: boolean;
  specialtyId: number | null;
  convocatoriaId: number | null;
  convocatoriaTitle: string | null;
  registration_comments: string | null;
  hasCredential: boolean;
  must_change_password: boolean;
  active: boolean;
  createdAt: string | null;
  approvedAt: string | null;
}

export interface UsuarioPendienteDTO {
  id: number;
  nombre: string;
  apellido: string;
  dni: string;
  email: string;
  comentarios?: string;
  credencialUrl?: string;
  convocatoriaId?: number | null;
  convocatoriaTitle?: string | null;
  createdAt: string;
}

export interface CreateUsuarioData {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  dni: string;
  role: RoleName;
  is_author: boolean;
  is_guest: boolean;
  specialtyId?: number | null;
}

export interface UpdateUsuarioData {
  username?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  dni?: string;
  role?: RoleName;
  is_author?: boolean;
  is_guest?: boolean;
  specialtyId?: number | null;
  active?: boolean;
}

export class UsuariosError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'UsuariosError';
  }
}

const createTemporaryPassword = (): string =>
  randomBytes(18).toString('base64url');

const toIsoDateOrNull = (
  value: Date | string | null | undefined,
): string | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const toUsuarioDTO = (usuario: Usuario, roleName: string): UsuarioDTO => {
  if (!isRoleName(roleName)) {
    throw new Error(`El usuario ${usuario.id} tiene un rol no válido.`);
  }

  return {
    id: usuario.id,
    username: usuario.username,
    email: usuario.email,
    first_name: usuario.first_name,
    last_name: usuario.last_name,
    profile_image: usuario.profile_image,
    dni: usuario.dni,
    role: roleName,
    is_author: usuario.is_author,
    is_guest: usuario.is_guest,
    specialtyId: usuario.specialtyId,
    convocatoriaId: usuario.convocatoriaId ?? null,
    convocatoriaTitle: usuario.convocatoria?.title ?? null,
    registration_comments: usuario.registration_comments ?? null,
    hasCredential: Boolean(usuario.credential_filename),
    must_change_password: usuario.must_change_password,
    active: usuario.active,
    createdAt: toIsoDateOrNull(usuario.createdAt),
    approvedAt: toIsoDateOrNull(usuario.approvedAt),
  };
};

const findUsuarioOrThrow = async (id: number): Promise<Usuario> => {
  const usuario = await Usuario.findByPk(id);
  if (!usuario) {
    throw new UsuariosError(404, 'Usuario no encontrado');
  }
  return usuario;
};

const findPendingUsuarioOrThrow = async (
  id: number,
  transaction: Transaction,
): Promise<Usuario> => {
  const usuario = await Usuario.findByPk(id, {
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!usuario) {
    throw new UsuariosError(404, 'Solicitud no encontrada');
  }
  if (
    usuario.active ||
    !usuario.is_guest ||
    !usuario.is_author ||
    usuario.approvedAt !== null
  ) {
    throw new UsuariosError(409, 'La solicitud ya no está pendiente');
  }
  return usuario;
};

const toUsuarioPendienteDTO = (usuario: Usuario): UsuarioPendienteDTO => ({
  id: usuario.id,
  nombre: usuario.first_name,
  apellido: usuario.last_name,
  dni: usuario.dni,
  email: usuario.email,
  ...(usuario.registration_comments
    ? { comentarios: usuario.registration_comments }
    : {}),
  ...(usuario.credential_filename
    ? { credencialUrl: `/api/usuarios/${usuario.id}/credencial` }
    : {}),
  convocatoriaId: usuario.convocatoriaId ?? null,
  convocatoriaTitle: usuario.convocatoria?.title ?? null,
  createdAt: toIsoDateOrNull(usuario.createdAt) ?? new Date(0).toISOString(),
});

export class UsuariosService {
  async backfillApprovalDates(): Promise<void> {
    const notifications = await Notificacion.findAll({
      where: {
        title: {
          [Op.in]: ['Cuenta aprobada', 'Cuenta habilitada', 'Cuenta deshabilitada'],
        },
      },
      attributes: ['userId', 'createdAt'],
      order: [['createdAt', 'ASC']],
    });
    const approvalDates = new Map<number, Date>();

    for (const notification of notifications) {
      if (!approvalDates.has(notification.userId)) {
        approvalDates.set(
          notification.userId,
          notification.createdAt ?? new Date(0),
        );
      }
    }

    for (const [userId, approvedAt] of approvalDates) {
      await Usuario.update(
        { approvedAt },
        { where: { id: userId, approvedAt: null } },
      );
    }

    await Usuario.update(
      { approvedAt: new Date() },
      { where: { active: true, approvedAt: null } },
    );
  }

  async findReviewers(): Promise<UsuarioDTO[]> {
    const usuarios = await Usuario.findAll({
      where: {
        active: true,
        specialtyId: { [Op.ne]: null },
      },
      attributes: { exclude: ['password'] },
      include: [
        {
          model: Rol,
          as: 'role',
          attributes: ['id', 'name'],
          where: { name: { [Op.in]: ['DDI', 'COMITE'] } },
          required: true,
        },
      ],
      order: [
        ['first_name', 'ASC'],
        ['last_name', 'ASC'],
      ],
    });

    return usuarios.map((usuario) => {
      const roleName = usuario.role?.name;
      if (!roleName) {
        throw new Error(`No se encontró el rol del usuario ${usuario.id}.`);
      }
      return toUsuarioDTO(usuario, roleName);
    });
  }

  async findAll(): Promise<UsuarioDTO[]> {
    const usuarios = await Usuario.findAll({
      attributes: { exclude: ['password'] },
      include: [
        { model: Rol, as: 'role', attributes: ['id', 'name'] },
        {
          model: Convocatoria,
          as: 'convocatoria',
          attributes: ['id', 'title'],
          required: false,
        },
      ],
      order: [['id', 'ASC']],
    });

    return usuarios.map((usuario) => {
      const roleName = usuario.role?.name;
      if (!roleName) {
        throw new Error(`No se encontró el rol del usuario ${usuario.id}.`);
      }
      return toUsuarioDTO(usuario, roleName);
    });
  }

  async findPendingRegistrations(): Promise<UsuarioPendienteDTO[]> {
    const usuarios = await Usuario.findAll({
      where: {
        active: false,
        is_guest: true,
        is_author: true,
        approvedAt: null,
      },
      attributes: [
        'id',
        'first_name',
        'last_name',
        'dni',
        'email',
        'registration_comments',
        'credential_filename',
        'convocatoriaId',
        'createdAt',
      ],
      include: [
        {
          model: Convocatoria,
          as: 'convocatoria',
          attributes: ['id', 'title'],
          required: false,
        },
      ],
      order: [['createdAt', 'ASC']],
    });

    return usuarios.map(toUsuarioPendienteDTO);
  }

  async findCredentialFilename(id: number): Promise<string | null> {
    const usuario = await Usuario.findByPk(id, {
      attributes: ['id', 'credential_filename'],
    });
    if (!usuario) {
      throw new UsuariosError(404, 'Usuario no encontrado');
    }
    return usuario.credential_filename;
  }

  async approvePendingRegistration(
    id: number,
    convocatoriaId?: number | null,
  ): Promise<ApprovalEmailRecipient> {
    return sequelize.transaction(async (transaction) => {
      const usuario = await findPendingUsuarioOrThrow(id, transaction);
      if (convocatoriaId !== undefined) {
        if (convocatoriaId !== null) {
          const conv = await Convocatoria.findByPk(convocatoriaId, { transaction });
          if (!conv || conv.estado !== 'ABIERTA') {
            throw new UsuariosError(
              400,
              'Solo se puede aceptar el perfil en una convocatoria abierta',
            );
          }
        }
        usuario.convocatoriaId = convocatoriaId;
      }
      usuario.active = true;
      usuario.approvedAt = new Date();
      await usuario.save({ transaction });
      await Notificacion.create(
        {
          userId: usuario.id,
          title: 'Cuenta aprobada',
          message: 'Tu cuenta fue aprobada. Ya puedes iniciar sesión.',
          read: false,
        },
        { transaction },
      );

      return {
        email: usuario.email,
        firstName: usuario.first_name,
        lastName: usuario.last_name,
      };
    });
  }

  async rejectPendingRegistration(id: number): Promise<string | null> {
    return sequelize.transaction(async (transaction) => {
      const usuario = await findPendingUsuarioOrThrow(id, transaction);
      const credentialFilename = usuario.credential_filename;
      await usuario.destroy({ transaction });
      return credentialFilename;
    });
  }

  async create(
    input: CreateUsuarioData,
  ): Promise<{ user: UsuarioDTO; temporaryPassword: string }> {
    try {
      await assertEmailDomainCanReceiveMail(input.email);
    } catch (error: unknown) {
      if (error instanceof EmailDomainValidationError) {
        throw new UsuariosError(400, error.message);
      }
      throw error;
    }

    return sequelize.transaction(async (transaction) => {
      const duplicate = await Usuario.findOne({
        where: {
          [Op.or]: [
            { username: input.username },
            { email: input.email },
            { dni: input.dni },
          ],
        },
        transaction,
      });
      if (duplicate) {
        throw new UsuariosError(
          409,
          'El nombre de usuario, correo o DNI ya está registrado',
        );
      }

      const role = await Rol.findOne({
        where: { name: input.role },
        transaction,
      });
      if (!role) {
        throw new UsuariosError(400, 'El rol seleccionado no existe');
      }

      const specialtyId = input.specialtyId ?? null;
      if (specialtyId !== null) {
        const specialty = await Especialidad.findByPk(specialtyId, { transaction });
        if (!specialty || !specialty.active) {
          throw new UsuariosError(400, 'La especialidad seleccionada no existe o está inactiva');
        }
      }

      const temporaryPassword = createTemporaryPassword();
      const password = await bcrypt.hash(temporaryPassword, 10);
      const usuario = await Usuario.create(
        {
          username: input.username,
          email: input.email,
          first_name: input.first_name,
          last_name: input.last_name,
          dni: input.dni,
          is_author: input.is_author,
          is_guest: input.is_guest,
          password,
          roleId: role.id,
          specialtyId,
          must_change_password: true,
          active: true,
          approvedAt: new Date(),
        },
        { transaction },
      );

      return {
        user: toUsuarioDTO(usuario, role.name),
        temporaryPassword,
      };
    });
  }

  async suspend(
    id: number,
    requesterId: number,
  ): Promise<{ user: UsuarioDTO; deactivated: boolean }> {
    const { user, deactivated } = await this.update(
      id,
      { active: false },
      requesterId,
    );
    return { user, deactivated };
  }

  async update(
    id: number,
    input: UpdateUsuarioData,
    requesterId: number,
  ): Promise<{ user: UsuarioDTO; activated: boolean; deactivated: boolean }> {
    if (input.email !== undefined) {
      try {
        await assertEmailDomainCanReceiveMail(input.email);
      } catch (error: unknown) {
        if (error instanceof EmailDomainValidationError) {
          throw new UsuariosError(400, error.message);
        }
        throw error;
      }
    }

    return sequelize.transaction(async (transaction) => {
      const usuario = await Usuario.findByPk(id, { transaction });
      if (!usuario) {
        throw new UsuariosError(404, 'Usuario no encontrado');
      }
      if (
        !usuario.active &&
        usuario.is_guest &&
        usuario.is_author &&
        usuario.approvedAt === null &&
        input.active === true
      ) {
        throw new UsuariosError(
          409,
          'Apruebe esta solicitud desde el panel de solicitudes de registro',
        );
      }
      const activated = input.active === true && !usuario.active;
      const deactivated = input.active === false && usuario.active;

      if (usuario.id === requesterId && input.active === false) {
        throw new UsuariosError(400, 'No puede suspender su propia cuenta');
      }

      const duplicateConditions = [];
      if (input.username !== undefined) {
        duplicateConditions.push({ username: input.username });
      }
      if (input.email !== undefined) {
        duplicateConditions.push({ email: input.email });
      }
      if (input.dni !== undefined) {
        duplicateConditions.push({ dni: input.dni });
      }
      if (duplicateConditions.length > 0) {
        const duplicate = await Usuario.findOne({
          where: {
            id: { [Op.ne]: id },
            [Op.or]: duplicateConditions,
          },
          transaction,
        });
        if (duplicate) {
          throw new UsuariosError(
            409,
            'El nombre de usuario, correo o DNI ya está registrado',
          );
        }
      }

      let roleName: string | undefined;
      if (input.role !== undefined) {
        const role = await Rol.findOne({
          where: { name: input.role },
          transaction,
        });
        if (!role) {
          throw new UsuariosError(400, 'El rol seleccionado no existe');
        }
        usuario.roleId = role.id;
        roleName = role.name;
      }

      if (input.specialtyId !== undefined && input.specialtyId !== null) {
        const specialty = await Especialidad.findByPk(input.specialtyId, {
          transaction,
        });
        if (!specialty || !specialty.active) {
          throw new UsuariosError(
            400,
            'La especialidad seleccionada no existe o está inactiva',
          );
        }
      }

      if (input.username !== undefined) usuario.username = input.username;
      if (input.email !== undefined) usuario.email = input.email;
      if (input.first_name !== undefined) usuario.first_name = input.first_name;
      if (input.last_name !== undefined) usuario.last_name = input.last_name;
      if (input.dni !== undefined) usuario.dni = input.dni;
      if (input.is_author !== undefined) usuario.is_author = input.is_author;
      if (input.is_guest !== undefined) usuario.is_guest = input.is_guest;
      if (input.specialtyId !== undefined) {
        usuario.specialtyId = input.specialtyId;
      }
      if (input.active !== undefined) usuario.active = input.active;
      if (
        deactivated &&
        usuario.is_guest &&
        usuario.is_author &&
        usuario.approvedAt === null
      ) {
        usuario.approvedAt = new Date();
      }

      await usuario.save({ transaction });

      if (activated) {
        await Notificacion.create(
          {
            userId: usuario.id,
            title: 'Cuenta habilitada',
            message: 'Tu cuenta fue habilitada. Ya puedes iniciar sesión.',
            read: false,
          },
          { transaction },
        );
      } else if (deactivated) {
        await Notificacion.create(
          {
            userId: usuario.id,
            title: 'Cuenta deshabilitada',
            message:
              'Un administrador deshabilitó tu cuenta. Contacta al equipo administrador si necesitas más información.',
            read: false,
          },
          { transaction },
        );
      }

      if (!roleName) {
        const role = await Rol.findByPk(usuario.roleId, { transaction });
        if (!role) {
          throw new Error(`No se encontró el rol del usuario ${usuario.id}.`);
        }
        roleName = role.name;
      }

      return { user: toUsuarioDTO(usuario, roleName), activated, deactivated };
    });
  }

  async resetPassword(id: number): Promise<{
    temporaryPassword: string;
    user: {
      id: number;
      email: string;
      first_name: string;
      last_name: string;
      username: string;
    };
  }> {
    const usuario = await findUsuarioOrThrow(id);
    const temporaryPassword = createTemporaryPassword();
    usuario.password = await bcrypt.hash(temporaryPassword, 10);
    usuario.must_change_password = true;
    usuario.failed_login_attempts = 0;
    usuario.locked_until = null;
    await usuario.save();

    return {
      temporaryPassword,
      user: {
        id: usuario.id,
        email: usuario.email,
        first_name: usuario.first_name,
        last_name: usuario.last_name,
        username: usuario.username,
      },
    };
  }
}
