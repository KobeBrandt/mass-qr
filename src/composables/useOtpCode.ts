import { computed, onScopeDispose, ref, watch } from 'vue'
import { generateCode, timeStep } from '../lib/totp'
import type { OtpAccount } from '../lib/types'

const TICK_MS = 1000
const now = ref(Date.now())
let users = 0
let timer: ReturnType<typeof setInterval> | undefined

function startClock(): void {
  now.value = Date.now()
  if (users++ === 0) timer = setInterval(() => { now.value = Date.now() }, TICK_MS)
}

function stopClock(): void {
  if (--users === 0) clearInterval(timer)
}

/** Live code for a time-based account. Stays empty for other types. */
export function useOtpCode(getOtp: () => OtpAccount | undefined) {
  const code = ref('')
  const otp = computed(() => {
    const account = getOtp()
    return account?.type === 'totp' ? account : undefined
  })
  const step = computed(() => (otp.value ? timeStep(otp.value, now.value) : 0))
  const secondsLeft = computed(() =>
    otp.value ? otp.value.period - (Math.floor(now.value / TICK_MS) % otp.value.period) : 0)

  startClock()
  onScopeDispose(stopClock)
  watch([otp, step], async ([account, currentStep], _previous, onCleanup) => {
    let isStale = false
    onCleanup(() => { isStale = true })
    const next = account ? await generateCode(account, currentStep) : ''
    if (!isStale) code.value = next
  }, { immediate: true })

  return { code, secondsLeft }
}
