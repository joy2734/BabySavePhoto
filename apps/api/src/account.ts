import type { Express } from 'express';
import { data, save, verifyPassword } from './store.js';
import { removeVideo } from './video.js';

export function accountRoutes(app: Express) {
  app.delete('/api/me', (req, res) => {
    const user = res.locals.user;
    const password = req.body?.password;
    if (typeof password !== 'string' || !verifyPassword(password, user.passwordHash))
      return res.status(403).json({ error: { code: 'PASSWORD', message: '비밀번호를 확인해 주세요.' } });
    const db = data();
    const owned = new Set(db.children.filter(c => c.ownerId === user.id).map(c => c.id));
    const photos = new Set(db.photos.filter(p => owned.has(p.childId) || p.ownerId === user.id).map(p => p.id));
    const posts = new Set(db.posts.filter(p => owned.has(p.childId) || p.authorId === user.id).map(p => p.id));
    const videos = db.photos.filter(p => photos.has(p.id) && p.videoType);
    db.users = db.users.filter(u => u.id !== user.id);
    db.sessions = db.sessions.filter(s => s.userId !== user.id);
    db.children = db.children.filter(c => !owned.has(c.id));
    for (const child of db.children) child.memberIds = (child.memberIds ?? []).filter(id => id !== user.id);
    db.diary = db.diary.filter(d => !owned.has(d.childId));
    db.invites = db.invites.filter(i => !owned.has(i.childId));
    db.care = db.care.filter(c => !owned.has(c.childId) && c.ownerId !== user.id);
    db.photos = db.photos.filter(p => !photos.has(p.id));
    db.posts = db.posts.filter(p => !posts.has(p.id));
    for (const post of db.posts) if (post.photoId && photos.has(post.photoId)) delete post.photoId;
    for (const item of [...db.photos, ...db.posts]) {
      item.likes = (item.likes ?? []).filter(uid => uid !== user.id);
      item.comments = (item.comments ?? []).filter(c => c.userId !== user.id);
    }
    db.notifications = db.notifications.filter(n => n.userId !== user.id && n.actorId !== user.id &&
      !owned.has(n.childId) && !(n.postId && posts.has(n.postId)) && !(n.photoId && photos.has(n.photoId)) &&
      !(!n.actorId && n.message.startsWith(user.name + '님이 ')));
    save();
    for (const video of videos) removeVideo(video.id);
    return res.status(204).end();
  });
}
