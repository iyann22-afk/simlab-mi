// Supabase Edge Function: download-published-sop
// Issues a short-lived signed URL ONLY for SOP documents whose status is 'diterbitkan'.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isSafeStoragePath(path: string): boolean {
  if (!path || path.startsWith('/') || path.includes('..') || path.includes('\\')) {
    return false;
  }
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Konfigurasi server tidak lengkap' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json().catch(() => ({}));
    const sopId = typeof body?.sopId === 'string' ? body.sopId.trim() : '';
    if (!sopId || !UUID_RE.test(sopId)) {
      return new Response(JSON.stringify({ error: 'sopId harus berupa UUID yang valid' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: doc, error: docErr } = await adminClient
      .from('sop_documents')
      .select('id, status, pdf_path')
      .eq('id', sopId)
      .maybeSingle();

    if (docErr || !doc) {
      return new Response(JSON.stringify({ error: 'Dokumen SOP tidak ditemukan' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (doc.status !== 'diterbitkan' || !doc.pdf_path || !isSafeStoragePath(doc.pdf_path)) {
      return new Response(
        JSON.stringify({ error: 'Dokumen SOP belum diterbitkan atau tidak memiliki file PDF yang valid' }),
        {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { data: signed, error: signErr } = await adminClient.storage
      .from('sop-pdfs')
      .createSignedUrl(doc.pdf_path, 60);

    if (signErr || !signed?.signedUrl) {
      return new Response(JSON.stringify({ error: signErr?.message ?? 'Gagal membuat tautan unduhan' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ signedUrl: signed.signedUrl }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
