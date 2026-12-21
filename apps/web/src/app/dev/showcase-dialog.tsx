import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

import { SAMPLE } from './showcase-samples'
import { Sample, ShowcaseSection } from './showcase-section'

export function ShowcaseDialog() {
  return (
    <ShowcaseSection id="dialog" title="Dialog" note="Dialog cho việc cần chọn hoặc nhập (SC18); nút đóng có tên từ màn (closeLabel). Thân dài đặt trong DialogBody: tiêu đề và hàng nút đứng yên, chỉ thân cuộn.">
      <div className="flex flex-wrap items-start gap-10">
        <Sample label="Dialog">
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>{SAMPLE.open}</DialogTrigger>
            <DialogContent closeLabel={SAMPLE.close}>
              <DialogHeader>
                <DialogTitle>Bạn muốn vào trang nào?</DialogTitle>
                <DialogDescription>Tài khoản của bạn có quyền quản trị, nên có hai trang để vào.</DialogDescription>
              </DialogHeader>
              <Field orientation="horizontal">
                <Checkbox id="dialog-remember" />
                <FieldLabel htmlFor="dialog-remember">
                  Ghi nhớ lựa chọn này
                </FieldLabel>
              </Field>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>Trang quản trị</DialogClose>
                <DialogClose render={<Button />}>Trang học</DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Sample>
        <Sample label="Dialog, tiêu đề dài">
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>Mở hộp tiêu đề dài</DialogTrigger>
            <DialogContent closeLabel={SAMPLE.close}>
              <DialogHeader>
                <DialogTitle>{SAMPLE.longLabel}</DialogTitle>
                <DialogDescription>{SAMPLE.alertBody}</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button />}>{SAMPLE.close}</DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Sample>
        <Sample label="Dialog, thân dài (DialogBody)">
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>Mở hộp thân dài</DialogTrigger>
            <DialogContent closeLabel={SAMPLE.close}>
              <DialogHeader>
                <DialogTitle>Khoảng ôn</DialogTitle>
                <DialogDescription>Hộp sau phải lâu hơn hộp trước.</DialogDescription>
              </DialogHeader>
              <DialogBody>
                <FieldGroup>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((box) => (
                    <Field key={box}>
                      <FieldLabel htmlFor={`dialog-long-${box}`}>{`Hộp ${box}`}</FieldLabel>
                      <Input id={`dialog-long-${box}`} defaultValue={String(box * 2)} />
                    </Field>
                  ))}
                </FieldGroup>
              </DialogBody>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>{SAMPLE.cancel}</DialogClose>
                <DialogClose render={<Button />}>Xong</DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Sample>
      </div>
    </ShowcaseSection>
  )
}
