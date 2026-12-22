// ─── Roles ────────────────────────────────────────────────────────────────────
/**
 * Roles de las cuentas de `users`. En uso: super_admin y admin.
 * 'organizador' y 'juez' quedan por compatibilidad (la migración 0006 los
 * convierte en admin).
 */
export type UserRole = "super_admin" | "admin" | "organizador" | "juez";

/** Rol de una sesión: los de `users` más el pescador de una competición. */
export type SessionRole = UserRole | "pescador";

// ─── Geography ────────────────────────────────────────────────────────────────
export interface ComunidadAutonoma {
  id: number;
  codigo: string;
  nombre: string;
  slug: string;
  createdAt: Date;
}

export interface Provincia {
  id: number;
  codigo: string;
  nombre: string;
  slug: string;
  comunidadAutonomaId: number;
  createdAt: Date;
}

// ─── Competitions ─────────────────────────────────────────────────────────────
export type ModalidadCompeticion =
  | "salmonidos_mosca"
  | "salmonidos_lance"
  | "salmonidos_mosca_duos"
  | "salmonidos_lance_duos";

export type NivelCompeticion =
  | "nacional"
  | "autonomica"
  | "provincial"
  | "social"
  | "open";

export type EstadoCompeticion =
  | "borrador"
  | "publicada"
  | "en_curso"
  | "finalizada"
  | "archivada";

/** Punto de un tramo y de su aparcamiento: «lat,lng» o un enlace de Google Maps. */
export interface TramoMapa {
  nombre: string;
  tramo: string | null;
  aparcamiento: string | null;
  /** Aviso para los pescadores, p. ej. un camino cortado. */
  notas?: string;
}

export interface Competition {
  id: string;
  slug: string;
  codigoAcceso: string;
  nombre: string;
  edicion: string;
  modalidad: ModalidadCompeticion;
  nivel: NivelCompeticion;
  comunidadAutonomaId: number | null;
  provinciaId: number | null;
  estado: EstadoCompeticion;
  fechaInicio: string;
  fechaFin: string;
  lugar: string;
  organizador: string;
  organizadorUserId: string | null;
  totalMangas: number;
  /** Mangas publicadas a los pescadores (de la 1 a esta). */
  mangasVisibles: number;
  /** Mangas con las plicas cerradas (de la 1 a esta). */
  mangasCerradas: number;
  minimaLongitud: number;
  rios: string[];
  tramos: string[];
  mapaUrl: string | null;
  tramosMapa: TramoMapa[];
  descripcion: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateCompetitionInput = Omit<
  Competition,
  "id" | "codigoAcceso" | "createdAt" | "updatedAt" | "mangasVisibles" | "mangasCerradas"
> & {
  /** Si no se indica, se genera uno al azar. */
  codigoAcceso?: string;
};
export type UpdateCompetitionInput = Partial<
  Omit<Competition, "id" | "slug" | "createdAt" | "updatedAt" | "mangasVisibles" | "mangasCerradas">
>;

// ─── User ─────────────────────────────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  nombre: string;
  rol: UserRole;
  createdAt: Date;
}

export interface UserWithPassword extends User {
  passwordHash: string;
}

// ─── Participante Individual ───────────────────────────────────────────────────
export interface Participante {
  id: string;
  nombre: string;
  /** Datos de alta (opcionales en participantes antiguos). */
  apellidos?: string;
  dni?: string | null;
  numeroLicencia?: string;
  numeroFederativa?: string;
  fechaNacimiento?: string | null;
  provinciaId?: number | null;
  /** Solo en nacionales y open (en el resto sale de la provincia). */
  comunidadAutonomaId?: number | null;
  /** Nombres de la provincia y su comunidad autónoma (solo lectura). */
  provincia?: string | null;
  comunidadAutonoma?: string | null;
  /** Usuario de acceso del pescador (nombre y 4 cifras), si ya lo tiene. */
  usuario?: string | null;
  /** Lote del sorteo, si ya se le ha asignado. */
  loteId?: string | null;
  /** Su contraseña, visible para el admin. */
  password?: string | null;
  /** Nº de inscripción: lo asigna la app. */
  plica: string;
  /** Pescador de alta competición (AC). */
  altaCompeticion?: boolean;
  /** Titular de su comunidad en una nacional: puntúa en la clasificación por comunidad. */
  titular?: boolean;
  club: string;
  turno: "A" | "B";
  tramo: string;
  rio: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateParticipanteInput = Omit<Participante, "id" | "createdAt" | "updatedAt">;
export type UpdateParticipanteInput = Partial<CreateParticipanteInput>;

// ─── Catch Session ─────────────────────────────────────────────────────────────
export interface CatchSession {
  id: string;
  pescadorId: string;
  manga: number;
  horaInicio: string | null;
  horaFin: string | null;
  juez: string;
  createdAt: Date;
}

export type CreateSessionInput = Omit<CatchSession, "id" | "createdAt">;

// ─── Catch Record ──────────────────────────────────────────────────────────────
export interface CatchRecord {
  id: string;
  pescadorId: string;
  sessionId: string | null;
  manga: number;
  tramo: string;
  rio: string;
  longitudCm: number;
  puntos: number;
  valida: boolean;
  hora: string | null;
  observaciones: string;
  juezId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateCatchInput = Omit<CatchRecord, "id" | "puntos" | "createdAt" | "updatedAt">;
export type UpdateCatchInput = Partial<Omit<CatchRecord, "id" | "createdAt" | "updatedAt">>;

// ─── Audit Log ────────────────────────────────────────────────────────────────
export interface AuditEntry {
  id: string;
  userId: string | null;
  accion: string;
  tabla: string | null;
  registroId: string | null;
  datosAnteriores: Record<string, unknown> | null;
  datosNuevos: Record<string, unknown> | null;
  createdAt: Date;
}

// ─── Rankings & Stats ─────────────────────────────────────────────────────────
export interface MangaResult {
  tallasEnCm: number[];
  puntos: number;
  posicion: number;
}

export interface PescadorStats {
  pescadorId: string;
  nombre: string;
  plica: string;
  club: string;
  turno: "A" | "B";
  tramo: string;
  rio: string;
  totalCapturas: number;
  capturasValidas: number;
  capturasMenores19: number;
  totalCm: number;
  totalPuntos: number;
  mejorPieza: number;
  posicion?: number;
  mangaResultados?: Record<number, MangaResult>;
}

export interface MangaStats {
  manga: number;
  dia: 1 | 2;
  sesion: "mañana" | "tarde";
  turno: "A" | "B";
  totalCapturas: number;
  capturasValidas: number;
  totalPuntos: number;
  pescadoresParticipantes: number;
}

export interface DashboardStats {
  totalPescadores: number;
  totalCapturas: number;
  totalPuntos: number;
  mangasActivas: number;
  topPescadores: PescadorStats[];
  recentCatches: RecentCatch[];
  bestFish: BestFish[];
}

export interface RecentCatch extends CatchRecord {
  nombre: string;
}

export interface BestFish {
  id: string;
  longitudCm: number;
  puntos: number;
  nombre: string;
  manga: number;
  hora: string | null;
  createdAt: Date;
}

// ─── Competition Settings ─────────────────────────────────────────────────────
export interface CompetitionSettings {
  nombre: string;
  edicion: string;
  fecha: string;
  lugar: string;
  organizador: string;
  totalMangas: number;
  minimaLongitud: number;
  rios: string[];
  tramos: string[];
}

// ─── API Response wrappers ────────────────────────────────────────────────────
export interface ApiSuccess<T> {
  data: T;
  message?: string;
}

export interface ApiError {
  error: string;
  details?: string;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
export interface AuthSession {
  user: {
    id: string;
    email: string;
    nombre: string;
    rol: UserRole;
  };
  token: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

// ─── Excel Import ─────────────────────────────────────────────────────────────
export interface ImportParticipanteRow {
  nombre: string;
  plica: string;
  club: string;
  tramo: string;
  rio: string;
}

export interface ImportResult {
  success: number;
  errors: Array<{ row: number; message: string }>;
}
