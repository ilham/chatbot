const form = document.getElementById('chat-form');
const input = document.getElementById('user-input');
const fileInput = document.getElementById('file-input');
const uploadBtn = document.getElementById('upload-btn');
const fileNameDiv = document.getElementById('file-name');
const chatBox = document.getElementById('chat-box');

// Conversation history for API
let conversationHistory = [];
let selectedFile = null;

// Handle upload button click
uploadBtn.addEventListener('click', function (e) {
  e.preventDefault();
  fileInput.click();
});

// Handle file selection
fileInput.addEventListener('change', function (e) {
  selectedFile = e.target.files[0];
  fileNameDiv.textContent = selectedFile ? `📎 ${selectedFile.name}` : '';
});

form.addEventListener('submit', async function (e) {
  e.preventDefault();

  const userMessage = input.value.trim();
  if (!userMessage && !selectedFile) return;

  let messageText = userMessage;

  // If file is selected, process it
  if (selectedFile) {
    try {
      // show preview at the moment of sending
      if (selectedFile.type.startsWith('image/')) {
        const objectUrl = URL.createObjectURL(selectedFile);
        const imgHtml = `<img class=\"file-preview\" src=\"${objectUrl}\" alt=\"preview\"/>`;
        appendMessage('system', imgHtml);
      } else {
        appendMessage('system', `📎 File attached: ${selectedFile.name}`);
      }

      const fileContent = await readFile(selectedFile);
      messageText = `[File: ${selectedFile.name}]\n${fileContent}\n\n${userMessage}`;
      appendMessage('user', `${userMessage} (with file: ${selectedFile.name})`);
      selectedFile = null;
      fileInput.value = '';
      fileNameDiv.textContent = '';
    } catch (error) {
      appendMessage('bot', `Error reading file: ${error.message}`);
      return;
    }
  } else {
    appendMessage('user', userMessage);
  }

  input.value = '';

  // Add user message to history
  conversationHistory.push({ role: 'user', text: messageText });

  try {
    // Show loading indicator
    const loadingMsg = appendMessage('bot', 'Gemini is thinking...');
    
    // Call API
    const response = await fetch('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(conversationHistory)
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();
    
    // Remove loading message
    if (loadingMsg && loadingMsg.parentNode) {
      chatBox.removeChild(loadingMsg);
    }

    // Add bot response to history and display
    const botResponse = data.result;
    conversationHistory.push({ role: 'model', text: botResponse });
    appendMessage('bot', botResponse);
  } catch (error) {
    console.error('Error:', error);
    appendMessage('bot', `Error: ${error.message}`);
  }
});

// Read file content
function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = function(e) {
      resolve(e.target.result);
    };
    
    reader.onerror = function(error) {
      reject(error);
    };
    
    reader.readAsText(file);
  });
}

function appendMessage(sender, text) {
  const msg = document.createElement('div');
  msg.classList.add('message', sender);
  
  // bot messages support markdown
  if (sender === 'bot') {
    msg.innerHTML = marked.parse(text);
  }
  // system messages may contain raw HTML (e.g., previews)
  else if (sender === 'system') {
    msg.innerHTML = text;
  }
  // everything else (user) is plain text
  else {
    msg.textContent = text;
  }
  
  chatBox.appendChild(msg);
  chatBox.scrollTop = chatBox.scrollHeight;

  // make previews clickable - open modal
  const imgs = msg.querySelectorAll('img.file-preview');
  imgs.forEach(img => {
    img.addEventListener('click', () => {
      openImageModal(img.src);
    });
  });

  return msg;
}

// modal creation and behavior
function openImageModal(src) {
  // create container
  const modal = document.createElement('div');
  modal.className = 'image-modal';

  const content = document.createElement('div');
  content.className = 'image-modal-content';

  const closeBtn = document.createElement('button');
  closeBtn.className = 'close-btn';
  closeBtn.innerHTML = '&times;';
  closeBtn.addEventListener('click', () => document.body.removeChild(modal));

  const img = document.createElement('img');
  img.src = src;
  let isDragging = false;
  let startX, startY;
  let origX = 0, origY = 0;

  img.addEventListener('mousedown', (e) => {
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    origX = img.offsetLeft;
    origY = img.offsetTop;
    img.style.cursor = 'grabbing';
  });
  document.addEventListener('mousemove', (e) => {
    if (isDragging) {
      img.style.position = 'relative';
      img.style.left = (origX + (e.clientX - startX)) + 'px';
      img.style.top = (origY + (e.clientY - startY)) + 'px';
    }
  });
  document.addEventListener('mouseup', () => {
    if (isDragging) {
      isDragging = false;
      img.style.cursor = 'grab';
    }
  });

  // slider
  // create wrappers for layout
  const imageWrapper = document.createElement('div');
  imageWrapper.className = 'image-wrapper';
  imageWrapper.appendChild(img);

  // vertical pan slider (rotated)
  const ySlider = document.createElement('input');
  ySlider.type = 'range';
  ySlider.min = -100;
  ySlider.max = 100;
  ySlider.step = 1;
  ySlider.value = 0;
  ySlider.className = 'vertical-slider';
  ySlider.addEventListener('input', () => {
    updateTransform();
  });
  imageWrapper.appendChild(ySlider);

  const sliderContainer = document.createElement('div');
  sliderContainer.className = 'slider-container';

  // horizontal pan slider
  const xSlider = document.createElement('input');
  xSlider.type = 'range';
  xSlider.min = -100;
  xSlider.max = 100;
  xSlider.step = 1;
  xSlider.value = 0;
  xSlider.addEventListener('input', () => {
    updateTransform();
  });
  sliderContainer.appendChild(xSlider);

  // zoom slider (at bottom)
  const zoomSlider = document.createElement('input');
  zoomSlider.type = 'range';
  zoomSlider.min = 0.5;
  zoomSlider.max = 3;
  zoomSlider.step = 0.01;
  zoomSlider.value = 1;
  zoomSlider.addEventListener('input', () => {
    updateTransform();
  });
  sliderContainer.appendChild(zoomSlider);

  function updateTransform() {
    const scale = zoomSlider.value;
    const tx = xSlider.value;
    const ty = -ySlider.value; // invert because slider rotated
    img.style.transform = `scale(${scale}) translate(${tx}px, ${ty}px)`;
  }

  // explicit exit button below sliders
  const exitBtn = document.createElement('button');
  exitBtn.className = 'exit-btn';
  exitBtn.textContent = 'Exit zoom';
  exitBtn.addEventListener('click', () => document.body.removeChild(modal));

  content.appendChild(closeBtn);
  content.appendChild(imageWrapper);
  content.appendChild(sliderContainer);
  content.appendChild(exitBtn);
  modal.appendChild(content);
  document.body.appendChild(modal);
}

