// Renders the blog list and single posts in the browser.
// Posts are Markdown files in content/blog/, edited through Pages CMS and served by /api/posts.

async function getJSON(url) {
  const res = await fetch(url)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Blog request failed (${res.status})`)
  return res.json()
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c])
}

function formatDate(iso) {
  return iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-AU', {day: 'numeric', month: 'long', year: 'numeric'}) : ''
}

// On Vercel, serve resized copies of our own images (widths must match "images.sizes" in vercel.json).
const canResize = !['localhost', '127.0.0.1'].includes(location.hostname)
function img(src, width) {
  if (!canResize || !src.startsWith('/')) return src
  return `/_vercel/image?url=${encodeURIComponent(src)}&w=${width}&q=75`
}

function showError(el, err) {
  console.error(err)
  el.innerHTML = `<p class="blog-empty">Sorry, the blog couldn't be loaded right now. Please try again later.</p>`
}

export async function renderPostList(el) {
  try {
    const posts = (await getJSON('/api/posts')) || []
    if (!posts.length) {
      el.innerHTML = `<p class="blog-empty">No posts yet — check back soon.</p>`
      return
    }
    el.innerHTML = posts.map((p) => `
      <a class="post-card" href="/post?slug=${encodeURIComponent(p.slug)}">
        <div class="post-card__img">${p.image ? `<img class="img-fill" src="${esc(img(p.image, 828))}" alt="${esc(p.alt)}" loading="lazy">` : ''}</div>
        <div class="post-card__body">
          <div class="post-date">${esc(formatDate(p.date))}</div>
          <h2>${esc(p.title)}</h2>
          ${p.excerpt ? `<p>${esc(p.excerpt)}</p>` : ''}
          <span class="post-card__more">Read more →</span>
        </div>
      </a>`).join('')
  } catch (err) {
    showError(el, err)
  }
}

export async function renderPost(el) {
  const slug = new URLSearchParams(location.search).get('slug')
  try {
    const post = slug && await getJSON(`/api/posts?slug=${encodeURIComponent(slug)}`)
    if (!post) {
      el.innerHTML = `<p class="blog-empty">We couldn't find that post. <a href="/blog">See all posts</a>.</p>`
      return
    }
    document.title = `${post.title} — Skyway Cleaning`
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', `https://www.skywaycleaning.com.au/post?slug=${encodeURIComponent(slug)}`)
    if (post.excerpt) document.querySelector('meta[name="description"]')?.setAttribute('content', post.excerpt)
    el.innerHTML = `
      <div class="post-date">${esc(formatDate(post.date))}</div>
      <h1>${esc(post.title)}</h1>
      ${post.image ? `<img class="post-cover" src="${esc(img(post.image, 1920))}" alt="${esc(post.alt)}">` : ''}
      <div class="post-body">${post.html}</div>
      <a class="back-link" href="/blog">← All posts</a>`
    for (const image of el.querySelectorAll('.post-body img')) {
      image.loading = 'lazy'
      const src = image.getAttribute('src')
      if (src) image.src = img(src, 1920)
    }
  } catch (err) {
    showError(el, err)
  }
}
