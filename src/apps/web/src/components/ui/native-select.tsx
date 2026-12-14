import * as React from "react"
import { cn } from "cn"

/**
 * 서버 폼에 값을 넘기는 네이티브 선택 상자다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | shadcn 입력 모양을 유지하고 POST 값을 보존
 */
function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="native-select"
      className={cn(
        "h-10 w-full rounded-lg border border-input bg-card px-2.5 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { NativeSelect }
