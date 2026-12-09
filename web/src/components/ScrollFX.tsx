import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/* Scroll behaviour for the landing page: depth, and reveals with a little Z in them.
 *
 * NATIVE SCROLLING, DELIBERATELY. An earlier build ran Lenis for Mercury-style inertial
 * scrolling. It reads as premium on a marketing site and as broken on a tool -- the page
 * keeps gliding after the wheel stops, which fights anyone scanning for a number. Removed.
 * The depth below does the work instead, and it does it without taking the scroll away.
 *
 * NO PARTICLE FIELD EITHER. A scroll-reactive petal canvas was built and removed: drifting
 * blossom over tables of chargeback figures competes with the numbers the page exists to
 * show. Atmosphere belongs in the footage, not on top of the content.
 *
 * DEPTH COMES FROM SPEED DIFFERENCES. Layers marked data-parallax move at their own rate
 * against the page, so foreground and background separate as you scroll. That is what reads
 * as three-dimensional -- not objects flying at the reader.
 *
 * FAILS SOFT. Reveal targets are visible in CSS and only hidden once a frame has genuinely
 * rendered. A backgrounded tab suspends requestAnimationFrame entirely, so tying visibility
 * to rAF-driven tweens renders a blank page; the watchdog below undoes it if no frame
 * arrives, and clears the inline styles gsap.fromTo writes on creation.
 */

export default function ScrollFX() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    document.documentElement.classList.add("fx-ready");

    let frames = 0;
    const countFrame = () => { frames++; };
    gsap.ticker.add(countFrame);

    const watchdog = window.setTimeout(() => {
      if (frames < 2) {
        // Nothing is animating. Reveal everything rather than leave the page empty.
        // Dropping the class alone is not enough: gsap.fromTo renders its start state
        // immediately, and an inline opacity:0 beats any stylesheet rule.
        document.documentElement.classList.remove("fx-ready");
        const targets = gsap.utils.toArray<HTMLElement>("[data-reveal]");
        gsap.killTweensOf(targets);
        gsap.set(targets, { clearProps: "all" });
      }
      gsap.ticker.remove(countFrame);
    }, 1200);

    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      ScrollTrigger.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    // Held so the safety sweep below can FINISH a reveal rather than fight it. Writing
    // opacity onto the element is not enough: the tween's start state is re-rendered by
    // ScrollTrigger on the next update, so the element goes straight back to invisible.
    const reveals: { el: HTMLElement; tw: gsap.core.Tween }[] = [];

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
        const kind = el.dataset.reveal || "rise";
        const from: gsap.TweenVars =
          kind === "tilt"
            ? { opacity: 0, y: 64, z: -220, rotateX: 12, transformOrigin: "50% 100%" }
            : kind === "swing"
            ? { opacity: 0, y: 36, z: -160, rotateY: -10, transformOrigin: "0% 50%" }
            : { opacity: 0, y: 46, z: -110 };

        const tw = gsap.fromTo(el, from, {
          opacity: 1, y: 0, z: 0, rotateX: 0, rotateY: 0,
          duration: 1, ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        });
        reveals.push({ el, tw });
      });

      // Depth. Each marked layer travels at its own rate against the page, so foreground
      // and background pull apart as you scroll.
      gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
        const depth = parseFloat(el.dataset.parallax || "0.12");
        gsap.fromTo(el,
          { yPercent: depth * 50 },
          {
            yPercent: -depth * 50, ease: "none",
            scrollTrigger: {
              trigger: el.closest("section") || el,
              start: "top bottom", end: "bottom top", scrub: 0.6,
            },
          });
      });

      // Full-bleed footage sections: the video drifts slower than the page and brightens
      // as the section reaches centre, so scrolling moves THROUGH a scene rather than past
      // a background image.
      gsap.utils.toArray<HTMLElement>(".scene-media").forEach((el) => {
        gsap.fromTo(el,
          { scale: 1.16, filter: "brightness(0.5) saturate(0.7)" },
          {
            scale: 1.0, filter: "brightness(0.82) saturate(1)", ease: "none",
            scrollTrigger: {
              trigger: el.closest("section") || el,
              start: "top bottom", end: "center center", scrub: 0.7,
            },
          });
      });

      // Light. A bloom behind each scene heading swells as it centres.
      gsap.utils.toArray<HTMLElement>(".scene-glow").forEach((el) => {
        gsap.fromTo(el,
          { opacity: 0, scale: 0.6 },
          {
            opacity: 1, scale: 1.25, ease: "none",
            scrollTrigger: {
              trigger: el.closest("section") || el,
              start: "top bottom", end: "bottom top", scrub: 1,
            },
          });
      });
    });

    /* Safety net for anything on screen but still invisible.
     *
     * The reveals are driven by ScrollTrigger, which updates on a rAF tick. The existing
     * watchdog above only covers the case where NO frame ever renders. The nastier case is
     * partial: a few frames run, so the watchdog stands down, and then the tab is
     * backgrounded or the frame budget collapses -- leaving elements that are plainly
     * inside the viewport sitting at opacity 0 with the inline style gsap.fromTo wrote.
     *
     * Blank content is the worst failure this page can have, so anything within the trigger
     * line that is still invisible gets its styles cleared. The sweep is throttled, runs
     * off scroll as well as a short timer, and unhooks itself the moment every reveal is
     * visible -- so on a healthy page it costs a handful of rect reads and then nothing. */
    let sweepTimer = 0;
    const landed = new Set<HTMLElement>();
    const sweep = () => {
      // Judge by tween progress, never by opacity.
      //
      // Opacity is transient: the watchdog above clears every reveal to visible at 1200ms,
      // and ScrollTrigger re-renders the hidden start state again on its next update. A
      // sweep reading opacity sees "nothing is hidden" during that window, retires itself,
      // and is already gone when the elements go back to invisible. Progress answers the
      // question that actually matters -- has this reveal landed? -- and does not lie.
      let pending = 0;
      reveals.forEach(({ el, tw }) => {
        if (landed.has(el) || tw.progress() === 1) return;
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.88 && r.bottom > 0) {
          // Detach the trigger so it cannot re-render the hidden start state on the next
          // update, then run the tween to its end so the element lands in exactly the
          // state a normal reveal would have left it in.
          //
          // The second argument is load-bearing. ScrollTrigger.kill(revert, allowAnimation)
          // KILLS THE ATTACHED TWEEN unless allowAnimation is true -- so killing the
          // trigger first and then calling progress(1) sets the playhead on a corpse and
          // the element stays invisible, silently, with no error anywhere.
          // Detach the trigger (keeping the tween -- ScrollTrigger.kill's second argument
          // is allowAnimation, and without it the tween is destroyed), then write the
          // resting state with the DOM rather than through gsap.
          //
          // Going through gsap here does not work, and that is the whole lesson of this
          // net: tw.progress(1) only moves a playhead, and a playhead still needs a render
          // to reach the screen. The frame loop being dead is the exact condition this code
          // exists to survive, so it cannot be built on anything that needs a frame. Two
          // inline style writes need nothing, and inline beats the html.fx-ready rule.
          tw.scrollTrigger?.kill(false, true);
          landed.add(el);
          el.style.opacity = "1";
          el.style.transform = "none";
        } else {
          pending++;
        }
      });
      // Retire only once every reveal has genuinely landed.
      if (!pending) stopSweeping();
    };
    const onScroll = () => {
      if (sweepTimer) return;
      sweepTimer = window.setTimeout(() => { sweepTimer = 0; sweep(); }, 450);
    };
    const stopSweeping = () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(sweepTimer);
      window.clearInterval(settle);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    // Cover the load itself, when no scroll has happened yet.
    const settle = window.setInterval(sweep, 1500);

    ScrollTrigger.refresh();

    return () => {
      stopSweeping();
      window.clearTimeout(watchdog);
      gsap.ticker.remove(countFrame);
      document.removeEventListener("visibilitychange", onVisible);
      ctx.revert();
      document.documentElement.classList.remove("fx-ready");
    };
  }, []);

  // Installs behaviour only; renders nothing.
  return null;
}
