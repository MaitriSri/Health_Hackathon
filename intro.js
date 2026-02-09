// ==================== MINDMATE INTRO CONTROLLER ====================
// Simple intro with animations - always shows, no localStorage

document.addEventListener('DOMContentLoaded', function() {
  let slideIndex = 0;
  const slides = document.querySelectorAll('.intro-slide');
  const totalSlides = slides.length;

  // Show logo
  const logo = document.querySelector('.intro-logo');
  if (logo) {
    logo.classList.add('active');
  }

  // Function to show slides one by one
  function showSlide(index) {
    // Remove active/exit from all slides
    slides.forEach(slide => {
      slide.classList.remove('active');
      slide.classList.remove('exit');
    });

    // Show current slide
    if (slides[index]) {
      slides[index].classList.add('active');

      // After slide display time, move to next or show final
      setTimeout(() => {
        if (index < totalSlides - 1) {
          slides[index].classList.add('exit');
          setTimeout(() => {
            showSlide(index + 1);
          }, 400); // Transition time
        } else {
          // Show final screen after last slide
          slides[index].classList.add('exit');
          setTimeout(() => {
            const finalScreen = document.querySelector('.intro-final');
            if (finalScreen) {
              finalScreen.classList.add('active');
            }
          }, 400);
        }
      }, 2000); // Time each slide is shown
    }
  }

  // Start slideshow
  setTimeout(() => {
    showSlide(0);
  }, 1500); // Wait after logo appears
});