import { onMounted, onUnmounted } from 'vue'

/**
 * 监听页面可见性变化：
 * - 页面隐藏时主动关闭 WebSocket 止损
 * - 页面重新可见时先补一次 REST 再恢复 WS（除非被调用方判定处于超时暂停态）
 */
export function useVisibilityWs({ onHide, onResume }) {
  const handleVisibility = () => {
    if (document.visibilityState === 'hidden') {
      if (typeof onHide === 'function') onHide()
    } else if (document.visibilityState === 'visible') {
      if (typeof onResume === 'function') onResume()
    }
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', handleVisibility)
  })

  onUnmounted(() => {
    document.removeEventListener('visibilitychange', handleVisibility)
  })
}
