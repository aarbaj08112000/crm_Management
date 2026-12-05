import { NextResponse } from 'next/server';
import { gatewayFetch } from '@/lib/whatsappGateway';
import { saveTemplateAttachment } from '../route';

export async function PUT(req, { params }) {
  const { id } = await params;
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

  const result = await gatewayFetch(`/api/v1/public/templates/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return NextResponse.json(result.payload, { status: result.status });
}

export async function DELETE(_req, { params }) {
  const { id } = await params;
  const result = await gatewayFetch(`/api/v1/public/templates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return NextResponse.json(result.payload, { status: result.status });
}
