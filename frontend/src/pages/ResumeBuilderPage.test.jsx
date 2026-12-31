import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ResumeBuilderPage from './ResumeBuilderPage'
import { deleteResumeApi, fetchResumesApi } from '../api/resumeApi'

vi.mock('../App', () => {
  const user = { id: 'test-user' }
  return { useCareer: () => ({ user }) }
})
vi.mock('../api/resumeApi', () => ({
  fetchResumesApi: vi.fn(),
  deleteResumeApi: vi.fn(),
}))

it('보관함에서 삭제를 취소하면 유지하고 확인하면 해당 이력서를 삭제한다', async () => {
  fetchResumesApi.mockResolvedValue([{ id: 'r1', title: '테스트 이력서', profile: {} }])
  render(<MemoryRouter><ResumeBuilderPage /></MemoryRouter>)
  fireEvent.click(await screen.findByText('내 이력서 보관함 (1)'))
  const row = (await screen.findByText('테스트 이력서')).closest('div').parentElement
  const remove = within(row).getByTitle('삭제')
  fireEvent.click(remove)
  fireEvent.click(within(screen.getByRole('alertdialog')).getByText('취소'))
  expect(deleteResumeApi).not.toHaveBeenCalled()
  expect(remove).toBeInTheDocument()

  fetchResumesApi.mockResolvedValue([])
  fireEvent.click(remove)
  fireEvent.click(within(screen.getByRole('alertdialog')).getByText('확인'))
  expect(await screen.findByText('삭제되었습니다.')).toBeInTheDocument()
  expect(deleteResumeApi).toHaveBeenCalledExactlyOnceWith('test-user', 'r1')
  expect(screen.queryByText('테스트 이력서')).not.toBeInTheDocument()
})
