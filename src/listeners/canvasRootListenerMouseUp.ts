/**
 * canvasRootListenerMouseUp — IC 根 mouseup / mouseleave 处理（K6 拆分）
 */
import { log } from '../core/diagnostics';
import { DRAG_START_THRESHOLD_PX } from '../constants';
import { applyClickSelectMode } from '../interaction/applyClickSelectMode';
import { clearCanvasTileDragCursorUnlessExportFlight } from '../interaction/setCanvasTileDragCursor';
import type { CanvasRootListenerRuntime } from './canvasRootListenerTypes';
import { resolveNodeDragCommitPositions, nodeScreenCenterFromDrag } from './canvasRootListenerDragGeometry';
import { parkMarqueeFocusOnCanvasRoot } from './canvasMarqueeFocus';
import { DATA_ATTR_EDGE_HIT } from '../domain/canvas-connector/interaction/portDomContract';

export function createCanvasRootMouseUpHandler(
  getRuntime: () => CanvasRootListenerRuntime,
  canvasRootEl: HTMLElement,
): (ev: MouseEvent) => void {
  return (ev: MouseEvent) => {
    if (ev.type === "mouseleave") {
      log("InfiniteCanvasDrag", "leave_ignored_no_commit", {
        clientX: ev.clientX,
        clientY: ev.clientY,
        buttons: ev.buttons,
      });
      return;
    }
    if (ev.button === 1) {
      getRuntime().panStateRef.current = null;
      getRuntime().setIsMiddlePanning(false);
      clearCanvasTileDragCursorUnlessExportFlight();
      document.body.style.userSelect = '';
      getRuntime().flushNotify();
      getRuntime().onHistoryGesture?.({ kind: "pan", phase: "end" });
    }

    if (ev.button === 0) {
      // 璺ㄥ垪鎷栧嚭鐢诲竷瀹夸富鏃?mouseleave 浼氳瑙?commit锛堟寜閽粛鎸変綇锛夛紱鐪熷疄鏉炬墜鐢?document 浼氳瘽 onSessionUp 澶勭悊
      if (
        ev.type === "mouseleave" &&
        (ev.buttons & 1) === 1 &&
        getRuntime().dragStateRef.current?.hasMoved
      ) {
        log("InfiniteCanvasDrag", "mouseleave skip commit while primary down", {
          clientX: ev.clientX,
          clientY: ev.clientY,
          nodeId: getRuntime().dragStateRef.current?.nodeId ?? null,
          dragSessionActive: getRuntime().dragSessionActiveRef.current,
        });
        return;
      }

      // 鎷栨嫿閲婃斁 & commit锛堣妭鐐规嫋鍔ㄥ凡鐢?capture 浼氳瘽 finishNodeDragFromEvent 澶勭悊锛?
      if (getRuntime().dragCommitHandledRef.current) {
        getRuntime().dragCommitHandledRef.current = false;
        getRuntime().marqueeStateRef.current = null;
        getRuntime().setMarqueeRectState(null);
        getRuntime().setIsMarqueeActive(false);
        clearCanvasTileDragCursorUnlessExportFlight();
        document.body.style.userSelect = '';
        return;
      }

      const rafId = getRuntime().rafRef.current;
      if (rafId != null) {
        cancelAnimationFrame(rafId);
        getRuntime().rafRef.current = null;
      }

      const d = getRuntime().dragStateRef.current;
      if (d && d.hasMoved) {
        // 绂佹渚濊禆 pendingDeltaRef锛氭渶鍚庝竴甯?rAF 宸?flush 鏃朵細鎶婂畠缃?null锛岃嫢姝ゅ鍐?if(delta) 鍒欐案涓?commit锛?
        // onAllNodePositionsCommit 涓嶈Е鍙戯紝鐖剁骇 tile 鐘舵€佷笉鏇存柊锛屾澗鎵嬪悗鐎戝竷娴侀噸绠楀嵆銆屽叾瀹冨浘澶嶄綅銆嶃€?
        const screenDx = ev.clientX - d.startX;
        const screenDy = ev.clientY - d.startY;
        const screenDist = Math.sqrt(screenDx * screenDx + screenDy * screenDy);
        if (screenDist < DRAG_START_THRESHOLD_PX) {
          // Treat tiny movement as click to avoid "click makes tile jump".
          d.hasMoved = false;
        }

        if (!d.hasMoved) {
          // Fall through to click path below.
        } else {
        const scale = getRuntime().scaleRef.current > 0 ? getRuntime().scaleRef.current : 1;
        const dx = (ev.clientX - d.startX) / scale;
        const dy = (ev.clientY - d.startY) / scale;
        const finalPositions = resolveNodeDragCommitPositions(getRuntime, d, dx, dy);
        const exportPinCommit = Boolean(
          getRuntime().exportDragPinNodeIdRef?.current
          && getRuntime().exportDragPinNodeIdRef?.current === d.nodeId,
        );
        // 杩囨浮鍐荤粨锛氶伩鍏?scale<1 鏃?contentBounds 璺冲彉瀵艰嚧 mouseup 鈥滆烦涓€涓嬧€?
        // 鍏抽敭锛氫笉瑕佸湪 mouseup 杩欎竴甯х珛鍒诲垏鍒扳€滄柊 contentBounds鈥濓紙minX/minY 浼氳烦鍙橈級銆?
        // 鍏堟部鐢ㄦ嫋鎷芥湡闂村喕缁撶殑 bounds锛屼繚璇佹澗鎵嬬敾闈㈢ǔ瀹氾紱寰呯埗绾?nodes 鍥炲啓鍚庡啀鑷劧杩囨浮銆?
        const stableBounds =
          getRuntime().frozenContentBoundsRef.current ??
          getRuntime().contentBoundsRef.current ??
          getRuntime().computeContentBounds(getRuntime().nodesRef.current, finalPositions);
        const frozen = {
          positions: finalPositions,
          contentBounds: stableBounds,
          armedAtMs: Date.now(),
        };
        getRuntime().postCommitFreezeRef.current = frozen;
        if (scale < 0.999) {
          try {
            console.log("[InfiniteCanvasFreeze] armed on mouseup commit", {
              scale,
              frozenMinX: frozen.contentBounds.minX,
              frozenMinY: frozen.contentBounds.minY,
              frozenMaxX: frozen.contentBounds.maxX,
              frozenMaxY: frozen.contentBounds.maxY,
              positionsCount: Object.keys(finalPositions).length,
              nodeId: d.nodeId,
              isMulti: d.isMulti,
            });
          } catch {
            /* ignore */
          }
        }

        const center = d.isMulti ? null : nodeScreenCenterFromDrag(getRuntime, d.nodeId, ev.clientX, ev.clientY);
        getRuntime().onNodeDragScreenMoveRef.current?.({
          clientX: ev.clientX,
          clientY: ev.clientY,
          nodeId: d.nodeId,
          isMulti: d.isMulti,
          nodeScreenCenterX: center?.x,
          nodeScreenCenterY: center?.y,
          phase: "release",
        });

        const logCtx = getRuntime().activeDragLogRef.current;
        if (logCtx) {
          getRuntime().logDrag("mouseup_commit", {
            seq: logCtx.seq,
            nodeId: d.nodeId,
            isMulti: d.isMulti,
            endClientX: ev.clientX,
            endClientY: ev.clientY,
            scale,
            worldDx: dx,
            worldDy: dy,
            finalPositionsCount: Object.keys(finalPositions).length,
            frozenContentBounds: frozen.contentBounds,
            exportPinCommit,
          });
        }

        getRuntime().commitDrag(finalPositions);
        getRuntime().setDragPositions(finalPositions);
        getRuntime().setDraggingId(null);
        }
      } else if (d && !d.hasMoved) {
        // 鏈嫋鍔?鈫?鍙兘涓哄崟鍑汇€備娇鐢ㄥ畾鏃跺櫒寤惰繜鎵ц锛屽弻鍑绘椂浼氳鍙栨秷
        if (!getRuntime().tryManualNodeDoubleClick(d.nodeId, ev.target)) {
        getRuntime().clearPendingClick("mousedown-new-click");
        const intent = getRuntime().clickIntentRef.current;
        log("I2I_CANVAS_CLICK", "mouseup click path", {
          nodeId: d.nodeId,
          hasIntent: !!intent,
          intentNodeId: intent?.nodeId ?? null,
          seq: getRuntime().activeDragLogRef.current?.seq ?? 0,
        });
        if (intent) {
          // TD-PAD-05: select-add / toggle-multi 鏃犻渶绛夊緟鍙屽嚮妫€娴嬶紝鐩存帴鎵ц閫変腑
          if (getRuntime().clickSelectMode === "select-add") {
            const cur = getRuntime().boxSelectedNodeIdsRef.current;
            const newSel = new Set(cur);
            newSel.add(intent.nodeId);
            getRuntime().applyBoxSelection(newSel);
          } else if (getRuntime().clickSelectMode === "toggle-multi") {
            const cur = getRuntime().boxSelectedNodeIdsRef.current;
            const newSel = new Set(cur);
            if (newSel.has(intent.nodeId)) newSel.delete(intent.nodeId);
            else newSel.add(intent.nodeId);
            getRuntime().applyBoxSelection(newSel);
          } else {
            getRuntime().clickTimerRef.current = setTimeout(() => {
              getRuntime().clickTimerRef.current = null;
              log("I2I_CANVAS_CLICK", "click timer fired", {
                nodeId: intent.nodeId,
                mode: getRuntime().clickSelectMode,
              });
              const cur = getRuntime().boxSelectedNodeIdsRef.current;
              let newSel: Set<string>;

              if (getRuntime().clickSelectMode === "toggle-single") {
                // 鐗规畩妯″紡锛氬崟鍑诲紑鍏冲綋鍓嶈妭鐐癸紱鍐嶆鍗曞嚮鐩存帴鍙栨秷
                newSel = cur.has(intent.nodeId) ? new Set() : new Set([intent.nodeId]);
              } else if (intent.ctrlKey || intent.metaKey) {
                // Ctrl/Cmd + 鐐瑰嚮锛氬垏鎹㈤€変腑鐘舵€?
                newSel = new Set(cur);
                if (newSel.has(intent.nodeId)) newSel.delete(intent.nodeId);
                else newSel.add(intent.nodeId);
              } else if (intent.wasSelected && cur.size === 1) {
                // 鐐瑰嚮宸查€変腑鐨勮妭鐐逛笖褰撳墠鍙湁涓€涓€変腑锛氬彇娑堥€夋嫨
                newSel = new Set();
              } else {
                // 鐐瑰嚮鏈€変腑鐨勮妭鐐癸紝鎴栫偣鍑诲凡閫変腑浣嗘湁澶氶€夛細鍗曢€夎鑺傜偣
                newSel = new Set([intent.nodeId]);
              }
              getRuntime().applyBoxSelection(newSel);
            }, 250); // 鍗曞嚮寤惰繜鏃堕棿锛堝皬浜庢祻瑙堝櫒榛樿鍙屽嚮闂撮殧 ~300ms锛?
          }
        }
        }
      }

      if (d) {
        getRuntime().onDragStateChangeRef.current?.(false);
      }
      getRuntime().dragStateRef.current = null;
      getRuntime().pendingDeltaRef.current = null;
      getRuntime().frozenPositionsRef.current.clear();
      getRuntime().frozenContentBoundsRef.current = null;

      // end drag log chain (for both drag & click)
      const logCtx = getRuntime().activeDragLogRef.current;
      if (logCtx) {
        const elapsedMs = Date.now() - logCtx.startedAtMs;
        getRuntime().logDrag("end", { seq: logCtx.seq, nodeId: logCtx.nodeId, elapsedMs });
        getRuntime().activeDragLogRef.current = null;
      }

      // Marquee release (blank drag + Ctrl+node drag share hit commit)
      const marqueePointerState = getRuntime().marqueeStateRef.current;
      const ctrlMarqueeOriginNodeId = marqueePointerState?.originNodeId;
      const finishedMarquee = getRuntime().lastMarqueeRectRef.current;
      const hadMeaningfulMarquee =
        getRuntime().marqueeGestureActiveRef.current &&
        finishedMarquee != null &&
        (finishedMarquee.width > 5 || finishedMarquee.height > 5);
      if (hadMeaningfulMarquee && finishedMarquee) {
        const hitIds = new Set(getRuntime().boxSelectedNodeIdsRef.current);
        log("IC_MARQUEE_DOM_HIT", "marquee_up_commit", {
          hitCount: hitIds.size,
          reusedMoveSnapshot: true,
          w: finishedMarquee.width,
          h: finishedMarquee.height,
        });
        getRuntime().applyBoxSelection(hitIds);
        // INV-LINK-MARQUEE-02: commit with finishedMarquee so edge-only hits persist.
        // Overlay is cleared below; do not emit null (that is blank-click clear).
        getRuntime().emitSelectionChange(hitIds, finishedMarquee);
        parkMarqueeFocusOnCanvasRoot(canvasRootEl);
      } else if (ctrlMarqueeOriginNodeId) {
        const cur = getRuntime().boxSelectedNodeIdsRef.current;
        const wasSelected = cur.has(ctrlMarqueeOriginNodeId);
        const newSel = applyClickSelectMode({
          mode: getRuntime().clickSelectMode,
          intent: {
            nodeId: ctrlMarqueeOriginNodeId,
            ctrlKey: true,
            metaKey: true,
            wasSelected,
          },
          currentSelected: cur,
        });
        getRuntime().applyBoxSelection(newSel);
        getRuntime().emitSelectionChange(newSel, null);
        parkMarqueeFocusOnCanvasRoot(canvasRootEl);
      }
      getRuntime().marqueeGestureActiveRef.current = false;
      getRuntime().marqueeStateRef.current = null;
      getRuntime().lastMarqueeRectRef.current = null;
      getRuntime().setMarqueeRectState(null);
      getRuntime().setIsMarqueeActive(false);

      // 鐐瑰嚮绌虹櫧澶勶細瑙﹀彂 onBlankClick锛堜弗鏍肩┖鐧斤紝涓嶅懡涓?tile / canvas-ui / menu锛?
      // 妗嗛€夋澗鎵嬩笉绠楃┖鐧界偣鍑伙紝閬垮厤娓呯┖鍒氭閫変腑鐨勮繛绾?
      if (!getRuntime().disabled && !d && !hadMeaningfulMarquee && !ctrlMarqueeOriginNodeId) {
        const target = ev.target instanceof Element ? ev.target : null;
        if (
          target &&
          !target.closest('[data-canvas-node]') &&
          !target.closest('[data-node-tile]') &&
          !target.closest('[data-canvas-ui]') &&
          !target.closest('[data-canvas-menu]') &&
          !target.closest('[data-canvas-port]') &&
          !target.closest(`[${DATA_ATTR_EDGE_HIT}]`)
        ) {
          getRuntime().onBlankClickRef.current?.();
        }
      }

      clearCanvasTileDragCursorUnlessExportFlight();
      document.body.style.userSelect = '';
    }
  };
}
