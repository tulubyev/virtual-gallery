import express, { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import pool from '../config/database';

const router = express.Router();
const { uploadToS3, StorageUnavailableError } = require('../services/s3-upload');
const { processImage, cleanupFiles } = require('../services/image-processor');

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, 'public/uploads'),
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'artwork-' + uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

router.post('/upload', upload.single('image'), async (req: Request, res: Response) => {
  const filesToCleanup: string[] = [];
  try {
    if (!req.file) return res.status(400).json({ error: 'No image file provided' });
    const { title, artist, year, medium, dimensions, style, country, epoch, description, tags } = req.body;

    filesToCleanup.push(req.file.path);

    let imageUrl: string, thumbnailUrl: string | undefined, mediumUrl: string | undefined;
    const variants = await processImage(req.file.path, req.file.filename);
    if (variants.thumbnail) filesToCleanup.push(variants.thumbnail.path);
    if (variants.medium) filesToCleanup.push(variants.medium.path);

    imageUrl = await uploadToS3(req.file.path, req.file.filename, req.file.mimetype);
    if (variants.thumbnail) thumbnailUrl = await uploadToS3(variants.thumbnail.path, variants.thumbnail.filename, variants.thumbnail.contentType);
    if (variants.medium) mediumUrl = await uploadToS3(variants.medium.path, variants.medium.filename, variants.medium.contentType);

    const result = await pool.query(
      `INSERT INTO artworks (title, artist_name, year_created, medium, dimensions, style, country, epoch, description, image_url, thumbnail_url, tags, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'active')
       RETURNING *, artwork_id as id, artist_name as artist`,
      [title || 'Untitled', artist || 'Unknown', year && !isNaN(parseInt(year)) ? parseInt(year) : null, medium, dimensions, style, country, epoch, description, imageUrl, thumbnailUrl || imageUrl, tags ? tags.split(',') : null]
    );

    const artwork = result.rows[0];
    if (mediumUrl) artwork.medium_url = mediumUrl;
    res.json({ success: true, artwork });
  } catch (error: any) {
    if (error instanceof StorageUnavailableError) {
      return res.status(503).json({ success: false, code: error.code, error: error.message });
    }
    res.status(500).json({ error: error.message });
  } finally {
    cleanupFiles(filesToCleanup);
  }
});

router.get('/random', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 7;
    const result = await pool.query(
      `SELECT artwork_id as id, title, artist_name as artist, image_url, thumbnail_url, country, epoch FROM artworks WHERE image_url IS NOT NULL AND status = 'published' ORDER BY RANDOM() LIMIT $1`,
      [limit]
    );
    res.json({ artworks: result.rows });
  } catch {
    res.json({ artworks: [] });
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const { status, style, country, epoch, collection, search, limit = '50', offset = '0' } = req.query as Record<string, string>;
    let query = 'SELECT *, artwork_id as id, artist_name as artist FROM artworks WHERE 1=1';
    let countQuery = 'SELECT COUNT(*)::int as total FROM artworks WHERE 1=1';
    const params: any[] = [];
    const countParams: any[] = [];
    let idx = 1;
    let cidx = 1;

    if (status) { query += ` AND status = $${idx++}`; countQuery += ` AND status = $${cidx++}`; params.push(status); countParams.push(status); }
    if (style) { query += ` AND style = $${idx++}`; countQuery += ` AND style = $${cidx++}`; params.push(style); countParams.push(style); }
    if (country) { query += ` AND country = $${idx++}`; countQuery += ` AND country = $${cidx++}`; params.push(country); countParams.push(country); }
    if (epoch) { query += ` AND epoch = $${idx++}`; countQuery += ` AND epoch = $${cidx++}`; params.push(epoch); countParams.push(epoch); }
    if (collection) { query += ` AND collection = $${idx++}`; countQuery += ` AND collection = $${cidx++}`; params.push(collection); countParams.push(collection); }
    if (search) {
      query += ` AND (LOWER(title) LIKE $${idx} OR LOWER(artist_name) LIKE $${idx})`;
      countQuery += ` AND (LOWER(title) LIKE $${cidx} OR LOWER(artist_name) LIKE $${cidx})`;
      params.push(`%${search.toLowerCase()}%`);
      countParams.push(`%${search.toLowerCase()}%`);
      idx++; cidx++;
    }

    query += ` ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx}`;
    params.push(parseInt(limit), parseInt(offset));

    const [result, countResult] = await Promise.all([pool.query(query, params), pool.query(countQuery, countParams)]);
    res.json({ success: true, artworks: result.rows, total: countResult.rows[0].total, limit: parseInt(limit), offset: parseInt(offset) });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/filters', async (_req: Request, res: Response) => {
  try {
    const [styles, countries, epochs, collections, statuses] = await Promise.all([
      pool.query("SELECT DISTINCT style FROM artworks WHERE style IS NOT NULL AND style != '' ORDER BY style"),
      pool.query("SELECT DISTINCT country FROM artworks WHERE country IS NOT NULL AND country != '' ORDER BY country"),
      pool.query("SELECT DISTINCT epoch FROM artworks WHERE epoch IS NOT NULL AND epoch != '' ORDER BY epoch"),
      pool.query("SELECT DISTINCT a.collection, COALESCE(c.name, a.collection) as collection_name FROM artworks a LEFT JOIN collections c ON c.slug = a.collection WHERE a.collection IS NOT NULL AND a.collection != '' ORDER BY collection_name"),
      pool.query("SELECT status, COUNT(*)::int as count FROM artworks GROUP BY status ORDER BY status"),
    ]);
    res.json({
      styles: styles.rows.map((r: any) => r.style),
      countries: countries.rows.map((r: any) => r.country),
      epochs: epochs.rows.map((r: any) => r.epoch),
      collections: collections.rows.map((r: any) => ({ slug: r.collection, name: r.collection_name })),
      statuses: statuses.rows,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/stats', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`SELECT status, COUNT(*)::int as count FROM artworks GROUP BY status`);
    const counts: Record<string, number> = { pending: 0, approved: 0, rejected: 0, published: 0 };
    result.rows.forEach((r: any) => { if (r.status in counts) counts[r.status] = r.count; });
    res.json(counts);
  } catch (error: any) {
    console.error('Artworks stats error:', error.message);
    res.status(500).json({ error: 'Failed to load stats' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const result = await pool.query('SELECT *, artwork_id as id, artist_name as artist FROM artworks WHERE artwork_id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true, artwork: result.rows[0] });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/:id/status', async (req: Request, res: Response) => {
  try {
    const { status, curator_notes, rejection_reason } = req.body;
    const validStatuses = ['draft', 'pending', 'active', 'approved', 'rejected', 'published', 'archived'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
    }

    const setClauses = ['status = $1', 'updated_at = NOW()'];
    const params: any[] = [status];
    let idx = 2;

    if (curator_notes !== undefined) { setClauses.push(`curator_notes = $${idx++}`); params.push(curator_notes); }
    if (rejection_reason !== undefined) { setClauses.push(`rejection_reason = $${idx++}`); params.push(rejection_reason); }

    params.push(req.params.id);
    const result = await pool.query(
      `UPDATE artworks SET ${setClauses.join(', ')} WHERE artwork_id = $${idx} RETURNING *, artwork_id as id, artist_name as artist`,
      params
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Artwork not found' });
    res.json({ success: true, artwork: result.rows[0] });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const artworkId = req.params.id;
    if (!artworkId || artworkId === 'undefined' || artworkId === 'null') {
      return res.status(400).json({ error: 'Invalid artwork ID' });
    }

    const { title, artist, style, period, technique, medium, dimensions, curator_notes, year, country, description, collection } = req.body;
    const setClauses = ['updated_at = NOW()'];
    const params: any[] = [];
    let idx = 1;

    if (title !== undefined) { setClauses.push(`title = $${idx++}`); params.push(title); }
    if (artist !== undefined) { setClauses.push(`artist_name = $${idx++}`); params.push(artist); }
    if (style !== undefined) { setClauses.push(`style = $${idx++}`); params.push(style); }
    if (period !== undefined) { setClauses.push(`epoch = $${idx++}`); params.push(period); }
    if (technique !== undefined) { setClauses.push(`technique = $${idx++}`); params.push(technique); }
    if (medium !== undefined) { setClauses.push(`medium = $${idx++}`); params.push(medium); }
    if (dimensions !== undefined) { setClauses.push(`dimensions = $${idx++}`); params.push(dimensions); }
    if (curator_notes !== undefined) { setClauses.push(`curator_notes = $${idx++}`); params.push(curator_notes); }
    if (year !== undefined) {
      const parsedYear = year ? parseInt(year) : null;
      if (parsedYear !== null && (isNaN(parsedYear) || parsedYear < 0 || parsedYear > new Date().getFullYear() + 1)) {
        return res.status(400).json({ error: 'Invalid year value' });
      }
      setClauses.push(`year_created = $${idx++}`); params.push(parsedYear);
    }
    if (country !== undefined) { setClauses.push(`country = $${idx++}`); params.push(country); }
    if (description !== undefined) { setClauses.push(`description = $${idx++}`); params.push(description); }
    if (collection !== undefined) { setClauses.push(`collection = $${idx++}`); params.push(collection); }

    if (setClauses.length === 1) return res.status(400).json({ error: 'No fields to update' });

    params.push(artworkId);
    const result = await pool.query(
      `UPDATE artworks SET ${setClauses.join(', ')} WHERE artwork_id = $${idx} RETURNING *, artwork_id as id, artist_name as artist`,
      params
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Artwork not found' });
    res.json({ success: true, artwork: result.rows[0] });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const archiveService = require('../services/archive');
    const artwork = await pool.query('SELECT * FROM artworks WHERE artwork_id = $1', [req.params.id]);
    if (artwork.rows.length === 0) return res.status(404).json({ error: 'Artwork not found' });

    const artworkData = artwork.rows[0];
    const sourceLocation = {
      section: 'artworks',
      label: 'Экспонаты',
      detail: artworkData.collection ? `Коллекция: ${artworkData.collection}` : null,
    };
    await archiveService.archiveEntity('artwork', req.params.id, artworkData, req.body.archived_by || 'curator', req.body.reason || null, sourceLocation);
    await pool.query('DELETE FROM artworks WHERE artwork_id = $1', [req.params.id]);
    res.json({ success: true, archived: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export = router;
