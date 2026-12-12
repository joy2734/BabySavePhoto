import type { Express, Response } from 'express';
import { data, id, save, type Post, type Child } from './store.js';
import { notify } from './push.js';

const missing = (res: Response) => res.status(404).json({ error: { message: '가족 게시글을 찾을 수 없습니다.' } });
const invalid = (res: Response) => res.status(400).json({ error: { message: '글 내용과 가족 공개 첨부 파일을 확인해 주세요.' } });
function present(post: Post) {
  const { photoId, ...fields } = post;
  const media = data().photos.find(item => item.id === photoId && item.childId === post.childId && item.visibility === 'family');
  return { ...fields, author: data().users.find(user => user.id === post.authorId)?.name, photoId: media?.id };
}

export function familyRoutes(app: Express) {
  const route = '/api/children/:childId/posts';
  app.use(route, (req, res, next) => {
    const user = res.locals.user.id;
    const child = data().children.find(c => c.id === req.params.childId && (c.ownerId === user || c.memberIds?.includes(user)));
    if (!child) return missing(res);
    res.locals.child = child;
    res.set('Cache-Control', 'private, no-store');
    next();
  });
  app.get(route, (_req, res) => {
    const posts = data().posts.filter(item => item.childId === res.locals.child.id)
      .sort((a,b) => Number(b.kind === 'notice') - Number(a.kind === 'notice') || b.createdAt.localeCompare(a.createdAt));
    res.json({ posts: posts.map(present) });
  });
  app.post(route, (req, res) => {
    const child: Child = res.locals.child;
    const authorId = res.locals.user.id;
    const { body, kind, photoId } = req.body ?? {};
    if (!['growth', 'news', 'notice'].includes(kind) || typeof body !== 'string' || !body.trim() || body.length > 2000) return invalid(res);
    if (kind === 'notice' && child.ownerId !== authorId) return res.status(403).json({ error: { message: '아이를 등록한 보호자만 공지할 수 있어요.' } });
    if (photoId !== undefined && !data().photos.some(p => p.id === photoId && p.childId === child.id && p.visibility === 'family')) return invalid(res);
    const post: Post = { id: id(), childId: child.id, authorId, body: body.trim(), kind, photoId, comments: [], likes: [], createdAt: new Date().toISOString() };
    data().posts.push(post);
    for (const recipient of new Set([child.ownerId, ...(child.memberIds ?? [])])) {
      if (recipient !== authorId) notify(recipient, child.id, kind === 'notice' ? '새 가족 공지가 있어요.' : '가족 게시판에 새 소식이 있어요.', undefined, post.id, authorId, kind === 'notice' ? 'New family notice' : 'New family post');
    }
    save(); return res.status(201).json({ post: present(post) });
  });
  const path = route + '/:postId';
  app.use(path, (req, res, next) => {
    const post = data().posts.find(p => p.childId === res.locals.child.id && p.id === req.params.postId);
    if (!post) return missing(res);
    res.locals.post = post;
    next();
  });
  app.post(path + '/likes', (_req, res) => {
    const post: Post = res.locals.post;
    const actor = res.locals.user.id;
    if (post.likes.includes(actor)) post.likes = post.likes.filter(uid => uid !== actor);
    else {
      post.likes.push(actor);
      if (post.authorId !== actor) notify(post.authorId, post.childId, '가족이 내 글에 공감했어요.', undefined, post.id, actor, 'Someone liked your post');
    }
    save(); res.json({ post: present(post) });
  });
  app.post(path + '/comments', (req, res) => {
    const post: Post = res.locals.post;
    const actor = res.locals.user;
    const body = req.body?.body;
    if (typeof body !== 'string' || !body.trim() || body.length > 500) return invalid(res);
    post.comments.push({ id: id(), userId: actor.id, name: actor.name, body: body.trim(), createdAt: new Date().toISOString() });
    if (post.authorId !== actor.id) notify(post.authorId, post.childId, '가족이 내 글에 댓글을 남겼어요.', undefined, post.id, actor.id, 'New comment on your post');
    save(); return res.status(201).json({ post: present(post) });
  });
  app.delete(path + '/comments/:commentId', (req, res) => {
    const post: Post = res.locals.post;
    const i = post.comments.findIndex(c => c.id === req.params.commentId && (c.userId === res.locals.user.id || res.locals.child.ownerId === res.locals.user.id));
    if (i < 0) return missing(res);
    post.comments.splice(i, 1);
    save(); return res.status(204).end();
  });
  app.delete(path, (_req, res) => {
    const post: Post = res.locals.post;
    if (![post.authorId, res.locals.child.ownerId].includes(res.locals.user.id)) return missing(res);
    data().posts = data().posts.filter(p => p.id !== post.id);
    data().notifications = data().notifications.filter(n => n.postId !== post.id);
    save(); return res.status(204).end();
  });
}
