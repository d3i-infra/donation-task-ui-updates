import { serializedTable } from './serialized_table'

describe('serializedTable', () => {
  it('donates the extraction error counts next to the deleted row count', () => {
    expect(serializedTable('chatgpt_conversations', [{ message: 'hi' }], 2, { SkippedMessage: 3 })).toEqual({
      chatgpt_conversations: [{ message: 'hi' }],
      'deleted row count': '2',
      'extraction errors': { SkippedMessage: 3 },
    })
  })

  it('always includes the extraction errors', () => {
    expect(serializedTable('t', [], 0, {})['extraction errors']).toEqual({})
  })
})
