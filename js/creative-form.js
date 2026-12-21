/* KCreativeForm.open(onDone, record?) : add or edit a creative. POST /api/creatives | PUT /api/creatives/{id} (multipart "data" + "files") */
(function () {
  const list = (s) => s.split(',').map((x) => ({ value: x, label: x }));
  const searchPosts = async (q) => ((await KunashApi.get('/api/posts/search', { q })) || []).map((p) => ({ value: p.id, label: p.title || p.caption || 'Post ' + p.id }));
  const thumb = (file) => new Promise((res) => { if (!/^image\//.test(file.type)) return res(''); const i = new Image(); i.onload = () => { const k = Math.min(1, 640 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.75)); }; i.onerror = () => res(''); i.src = URL.createObjectURL(file); });
  window.KCreativeForm = { async open(onDone, r) {
    const [users, clients, camps] = await Promise.all([KLookup.users(), KLookup.clients(), KunashApi.getPage('/api/campaigns', { size: 100 }).then((x) => x.content || []).catch(() => [])]);
    const v = r || {}, f = (name, label, type, extra = {}) => ({ name, label, type, value: v[name], ...extra });
    KModal.form({ variant: 'drawer', size: 'lg', title: r ? 'Edit creative' : 'New creative', subtitle: 'Brief, file and ad copy in one place', icon: 'upload', submitLabel: r ? 'Save changes' : 'Add creative', successMessage: r ? 'Creative updated' : 'Creative added', fields: [
      f('title', 'Creative title', 'text', { required: true, full: true }),
      f('clientId', 'Client', 'select', { required: true, options: clients }), f('campaignId', 'Campaign', 'select', { options: camps.map((c) => ({ value: c.id, label: c.name })) }),
      f('creativeType', 'Creative type', 'select', { required: true, options: list('Image,Carousel,Video,Reel,Story,Banner,PDF') }), f('size', 'Size', 'select', { options: list('1080x1080 (square),1080x1350 (portrait),1080x1920 (story or reel),1200x628 (link ad),1920x1080 (landscape),Custom') }),
      f('platforms', 'Platforms', 'chips', { multiple: true, options: list('Facebook,Instagram,LinkedIn,YouTube,Google Ads,WhatsApp') }),
      f('objective', 'Objective', 'select', { options: list('Awareness,Engagement,Traffic,Lead generation,Sales') }), f('priority', 'Priority', 'select', { options: list('Low,Medium,High') }),
      f('designerId', 'Designer', 'select', { options: users }), f('dueDate', 'Due date', 'date', { required: true, value: String(v.dueDate || '').slice(0, 10) }),
      { name: 'image', label: r ? 'New image version' : 'Image (up to 5 MB)', type: 'image' }, { name: 'file', label: 'Or video / PDF', type: 'file', accept: '.pdf,video/*' },
      f('headline', 'Headline', 'text', { full: true }), f('adCopy', 'Ad copy or caption', 'textarea'),
      f('cta', 'Call to action', 'select', { options: list('Learn more,Shop now,Sign up,Book now,Contact us,Download') }), f('landingUrl', 'Landing page link', 'url', { placeholder: 'https://' }),
      f('tags', 'Tags', 'tags'), f('brief', 'Design brief', 'textarea'), f('notes', 'Internal notes', 'textarea', { help: 'Not visible to the client' }),
      f('postId', 'Link to a post', 'search', { fetch: searchPosts, valueLabel: v.postTitle })],
      onSubmit: async (val, files, h) => { const file = files.image || (files.file || [])[0], fail = (k, m) => { const e = new Error(m); e.fields = { [k]: m }; throw e; };
        if (!file && !r) fail('image', 'Choose an image, video or PDF.');
        if (val.landingUrl && !/^https?:\/\/\S+$/.test(val.landingUrl)) fail('landingUrl', 'Start the link with https://');
        const data = { ...val }; delete data.image; delete data.file;
        if (file) { data.fileName = file.name; data.fileSize = file.size; if (window.DEMO) data.preview = await thumb(file); }
        await KunashApi.upload(r ? 'PUT' : 'POST', '/api/creatives' + (r ? '/' + r.id : ''), data, file ? { files: [file] } : {}, (p) => h.progress(p)); onDone && onDone(); } });
  } };
})();