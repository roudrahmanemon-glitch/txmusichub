import { admin, db, storage } from 'hatchable';
import crypto from 'node:crypto';

export const access = 'public';
export const methods = ['GET', 'POST', 'DELETE'];

export default async function(req, res) {
  try {
    if (req.method === 'GET') {
      const isAdmin = req.query?.admin === '1';
      if (isAdmin && !(await admin.require(req, res))) return;
      const result = await db.query(
        isAdmin
          ? 'SELECT id,title,description,thumbnail_url,storage_key,bytes,published,created_at FROM videos ORDER BY created_at DESC LIMIT 100'
          : 'SELECT id,title,description,thumbnail_url,storage_key,bytes,published,created_at FROM videos WHERE published=true ORDER BY created_at DESC LIMIT 60'
      );
      const videos = await Promise.all(result.rows.map(async row => ({
        id: row.id, title: row.title, description: row.description,
        thumbnail_url: row.thumbnail_url, bytes: Number(row.bytes),
        published: row.published, created_at: row.created_at,
        url: await storage.url(row.storage_key)
      })));
      return res.json({ videos });
    }

    if (!(await admin.require(req, res))) return;

    if (req.method === 'POST') {
      const file = (req.files || []).find(f => f.field === 'file');
      const title = String(req.body?.title || '').trim().slice(0, 180);
      const description = String(req.body?.description || '').trim().slice(0, 2000);
      const thumbnail = String(req.body?.thumbnail_url || '').trim();
      const publish = req.body?.published === 'yes';
      if (!file?.buffer) return res.status(400).json({ error: 'Choose an MP4 file first.' });
      if (!title) return res.status(400).json({ error: 'Enter a video title.' });
      if (file.buffer.length > 20 * 1024 * 1024) return res.status(413).json({ error: 'Video is too large. Maximum is 20 MB per MP4.' });
      const b = file.buffer;
      const isMp4 = b.length >= 12 && b.toString('ascii', 4, 8) === 'ftyp';
      if (!isMp4) return res.status(415).json({ error: 'This file is not a valid MP4 video.' });
      if (thumbnail && !/^https:\/\//i.test(thumbnail)) return res.status(400).json({ error: 'Thumbnail must be an HTTPS image URL.' });
      const key = 'videos/' + crypto.randomUUID() + '.mp4';
      await storage.put(key, b, 'video/mp4');
      await db.query(
        'INSERT INTO videos (title,description,thumbnail_url,storage_key,content_type,bytes,published) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [title, description, thumbnail, key, 'video/mp4', b.length, publish]
      );
      return res.json({ ok: true, message: publish ? 'Video uploaded and published.' : 'Video uploaded as a draft.' });
    }

    if (req.method === 'DELETE') {
      const id = Number(req.body?.id);
      if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid video ID.' });
      const found = await db.query('SELECT storage_key FROM videos WHERE id=$1', [id]);
      if (!found.rows.length) return res.status(404).json({ error: 'Video not found.' });
      await storage.del(found.rows[0].storage_key);
      await db.query('DELETE FROM videos WHERE id=$1', [id]);
      return res.json({ ok: true });
    }
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    console.error('Video library error:', err?.stack || err);
    return res.status(500).json({ error: 'Video operation failed. Try a smaller MP4 file.' });
  }
}