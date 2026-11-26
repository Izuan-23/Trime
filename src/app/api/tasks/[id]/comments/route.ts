import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { sendPushToUser } from '@/lib/push/sender';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id: taskId } = await params;
  const body = await req.json();
  const content = String(body.content || '').trim();
  const attachments: Array<{
    fileName: string;
    fileUrl: string;
    mimeType: string;
    fileSize: number;
  }> = Array.isArray(body.attachments) ? body.attachments : [];

  if (!content && attachments.length === 0) {
    return NextResponse.json({ error: 'Comment content or attachment is required.' }, { status: 400 });
  }

  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 });

  const comment = await prisma.comment.create({
    data: {
      content,
      taskId,
      authorId: user.id,
      attachments: {
        create: attachments.map((a) => ({
          fileName: a.fileName,
          fileUrl: a.fileUrl,
          mimeType: a.mimeType || 'application/octet-stream',
          fileSize: Number(a.fileSize || 0),
        })),
      },
    },
    include: {
      author: { select: { id: true, name: true, email: true, avatarColor: true } },
      attachments: true,
    },
  });

  await prisma.activityLog.create({
    data: {
      action: 'comment_added',
      entityType: 'comment',
      entityId: comment.id,
      entityName: task.title,
      metadata: JSON.stringify({ snippet: content.slice(0, 100) }),
      projectId: task.projectId,
      userId: user.id,
    },
  });

  const notifyUserIds = new Set<string>();
  if (task.creatorId !== user.id) notifyUserIds.add(task.creatorId);
  if (task.assigneeId && task.assigneeId !== user.id) notifyUserIds.add(task.assigneeId);

  for (const targetUserId of notifyUserIds) {
    const linkUrl = `/projects/${task.projectId}?task=${task.id}`;
    const bodyText = content || `Attached ${attachments.length} file(s)`;
    await prisma.notification.create({
      data: {
        type: 'comment_mention',
        title: `${user.name} commented on "${task.title}"`,
        body: bodyText,
        linkUrl,
        userId: targetUserId,
      },
    });
    void sendPushToUser(targetUserId, {
      title: `${user.name} commented on "${task.title}"`,
      body: bodyText,
      url: linkUrl,
      tag: `trime-comment-${comment.id}`,
    });
  }

  return NextResponse.json(comment);
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await params;
  const { searchParams } = new URL(req.url);
  const commentId = searchParams.get('commentId');
  if (!commentId) return NextResponse.json({ error: 'Missing commentId' }, { status: 400 });

  await prisma.comment.deleteMany({
    where: { id: commentId, authorId: user.id },
  });

  return NextResponse.json({ ok: true });
}
