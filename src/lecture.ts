import pg from "pg";

// A timestamp without time zone is returned as PostgreSQL wrote it. Turning it
// into a Date would apply the server's time zone to a value that has none.
pg.types.setTypeParser(pg.types.builtins.TIMESTAMP, (valeur) => valeur);
// A bigint (cost in nano-dollars) can exceed Number.MAX_SAFE_INTEGER.
pg.types.setTypeParser(pg.types.builtins.INT8, (valeur) => BigInt(valeur));

export type Requete = <Ligne extends pg.QueryResultRow>(
  sql: string,
  parametres?: readonly unknown[],
) => Promise<Ligne[]>;

/**
 * The only way the tools reach the database. Every call runs in its own
 * READ ONLY transaction: a second lock on top of the role's rights, so that
 * a server pointed at the wrong user by mistake still cannot write.
 */
export class Lecture {
  private constructor(private readonly pool: pg.Pool) {}

  static depuis(urlBase: string): Lecture {
    return new Lecture(new pg.Pool({ connectionString: urlBase, max: 2 }));
  }

  async lire<T>(travail: (requete: Requete) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN TRANSACTION READ ONLY");
      const resultat = await travail(async (sql, parametres) => {
        const { rows } = await client.query(sql, parametres as unknown[] | undefined);
        return rows;
      });
      await client.query("COMMIT");
      return resultat;
    } catch (erreur) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw erreur;
    } finally {
      client.release();
    }
  }

  fermer(): Promise<void> {
    return this.pool.end();
  }
}
