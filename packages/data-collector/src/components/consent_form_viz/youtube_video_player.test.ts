import { youtubeEmbedUrl, youtubeVideoId } from './youtube_video_player'

// The same cases as test_table_extractor.py's youtube_video_id tests, so the
// two parsers accept and reject the same URLs.
describe('youtubeVideoId', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com/watch?v=dQw4w9WgXcQ&t=10s',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ'
  ])('accepts %s', (url) => {
    expect(youtubeVideoId(url)).toBe('dQw4w9WgXcQ')
  })

  it.each([
    'https://vimeo.com/123456',
    'https://www.youtube.com/watch?v=short',
    'javascript:alert(1)',
    'https://evil.example/youtube.com/watch?v=dQw4w9WgXcQ',
    'not a url'
  ])('rejects %s', (url) => {
    expect(youtubeVideoId(url)).toBeNull()
  })
})

it('embeds through the privacy-enhanced domain with the JS API enabled', () => {
  expect(youtubeEmbedUrl('dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?enablejsapi=1&rel=0')
})
