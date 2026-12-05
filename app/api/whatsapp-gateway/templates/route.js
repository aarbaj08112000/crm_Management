import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { gatewayFetch } from '@/lib/whatsappGateway';
import { getBaseUploadDir } from '@/lib/upload';

export async function saveTemplateAttachment(req, attachment) {
  const uploadDir = path.join(getBaseUploadDir(), 'uploads', 'templates');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const buffer = Buffer.from(await attachment.arrayBuffer());
  const originalFilename = attachment.name || 'attachment';
  const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}-${originalFilename.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
  fs.writeFileSync(path.join(uploadDir, uniqueName), buffer);

  const envBase = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL || '').replace(/\/+$/, '');
  const origin = envBase || req.nextUrl.origin;

  return {
    url: `${origin}/uploads/templates/${uniqueName}`,
    filename: originalFilename,
    mimetype: attachment.type || 'application/octet-stream',
  };
}

export async function GET() {
  const result = await gatewayFetch('/api/v1/public/templates');
  return NextResponse.json(result.payload, { status: result.status });
}

export async function POST(req) {
  const contentType = req.headers.get('content-type') || '';
  let payload;

  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData();
    const name = formData.get('name');
    const type = formData.get('type') || 'text';
    const content = formData.get('content');
    const attachment = formData.get('attachment');
    const mediaUrl = formData.get('mediaUrl');
    const filename = formData.get('filename');
    const mimetype = formData.get('mimetype');

    let media = null;
    if (type !== 'text') {
      if (attachment && typeof attachment.arrayBuffer === 'function' && attachment.size > 0) {
        media = await saveTemplateAttachment(req, attachment);
      } else if (mediaUrl) {
        media = {
          url: String(mediaUrl).trim(),
          filename: String(filename || 'attachment').trim(),
          mimetype: String(mimetype || 'application/octet-stream').trim(),
        };
      }
    }

    payload = { name, type, content, media };
  } else {
    payload = await req.json().catch(() => ({}));
  }

  const result = await gatewayFetch('/api/v1/public/templates', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return NextResponse.json(result.payload, { status: result.status });
}
