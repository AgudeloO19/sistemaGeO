// ============================================================================
// Cliente WordPress REST API
//
// En esta fase del proyecto se usa SOLO para lectura (auditar borradores,
// listar posts, leer metadatos canónicos del backend en vez de scrapear).
//
// Los métodos de escritura (updatePost, updateMeta) están implementados pero
// se invocan únicamente desde `recommendations/appliers/wordpress.ts`, que
// hoy está en stub. Cuando quieras activar el modo "auto-fix", basta con
// quitar el flag `dryRun` desde el dashboard — la infraestructura ya existe.
// ============================================================================

export interface WordPressAuth {
  username: string;
  applicationPassword: string;
}

export interface WordPressClientOptions {
  baseUrl: string; // e.g. https://midominio.com/wp-json/
  auth?: WordPressAuth;
  userAgent?: string;
  timeoutMs?: number;
}

export interface WPPost {
  id: number;
  link: string;
  title: { rendered: string };
  content: { rendered: string };
  excerpt: { rendered: string };
  date: string;
  modified: string;
  status: string;
  author: number;
  meta?: Record<string, unknown>;
  yoast_head_json?: Record<string, unknown>;
}

export class WordPressClient {
  constructor(private readonly opts: WordPressClientOptions) {}

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    const h: Record<string, string> = {
      'User-Agent': this.opts.userAgent ?? 'sistemaGeO/0.1',
      Accept: 'application/json',
      ...extra,
    };
    if (this.opts.auth) {
      const token = Buffer.from(
        `${this.opts.auth.username}:${this.opts.auth.applicationPassword}`,
      ).toString('base64');
      h.Authorization = `Basic ${token}`;
    }
    return h;
  }

  private url(path: string): string {
    const base = this.opts.baseUrl.endsWith('/') ? this.opts.baseUrl : `${this.opts.baseUrl}/`;
    return new URL(path.replace(/^\//, ''), base).toString();
  }

  async info(): Promise<{ name: string; description: string; url: string } | null> {
    try {
      const r = await fetch(this.url(''), { headers: this.headers() });
      if (!r.ok) return null;
      const data = (await r.json()) as Record<string, unknown>;
      return {
        name: String(data.name ?? ''),
        description: String(data.description ?? ''),
        url: String(data.url ?? ''),
      };
    } catch {
      return null;
    }
  }

  async listPosts(params: { perPage?: number; page?: number } = {}): Promise<WPPost[]> {
    const u = new URL(this.url('wp/v2/posts'));
    u.searchParams.set('per_page', String(params.perPage ?? 10));
    u.searchParams.set('page', String(params.page ?? 1));
    u.searchParams.set('_embed', '1');
    const r = await fetch(u.toString(), { headers: this.headers() });
    if (!r.ok) throw new Error(`WP listPosts ${r.status}`);
    return (await r.json()) as WPPost[];
  }

  async getPost(id: number): Promise<WPPost> {
    const r = await fetch(this.url(`wp/v2/posts/${id}`), { headers: this.headers() });
    if (!r.ok) throw new Error(`WP getPost ${r.status}`);
    return (await r.json()) as WPPost;
  }

  /**
   * Actualiza un post. Requiere auth con permisos `edit_posts`.
   * NO se llama en el flujo actual de "solo recomendaciones".
   */
  async updatePost(id: number, patch: Partial<WPPost> & Record<string, unknown>): Promise<WPPost> {
    if (!this.opts.auth) throw new Error('updatePost requiere autenticación');
    const r = await fetch(this.url(`wp/v2/posts/${id}`), {
      method: 'POST',
      headers: this.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(patch),
    });
    if (!r.ok) throw new Error(`WP updatePost ${r.status}: ${await r.text()}`);
    return (await r.json()) as WPPost;
  }

  async updatePostMeta(id: number, key: string, value: unknown): Promise<WPPost> {
    return this.updatePost(id, { meta: { [key]: value } });
  }
}
