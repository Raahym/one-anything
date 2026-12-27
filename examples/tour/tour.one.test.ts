import { expect, open, test } from 'one/test'

test('Turn the solid and go home', async () => {
  const app = await open('/solid')
  await app.getByRole('button', { name: 'Spin' }).tap()
  await app.clock.advance(600)
  await app.getByRole('button', { name: 'Back to One' }).tap()
  await expect(app.getByText('One')).toExist()
})

test('Jump to the middle of the list', async () => {
  const app = await open('/rows')
  await app.getByRole('button', { name: 'Row 5,000' }).tap()
  await app.clock.advance(500)
  await expect(app.getByText('5,000')).toExist()
})

test('Preview a ticket', async () => {
  const app = await open('/parts')
  await app.getByRole('button', { name: 'View ticket' }).tap()
  await expect(app.getByText('Your trip')).toExist()
  await app.getByRole('button', { name: 'Done' }).tap()
})
