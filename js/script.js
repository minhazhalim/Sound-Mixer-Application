import {Timer} from './timer.js';
import {UserInterface} from './userInterface.js';
import {PresetManager} from './presetManager.js';
import {SoundManager} from './soundManager.js';
import {sounds,defaultPresets} from './soundData.js';
class AmbientMixer {
     constructor(){
          this.soundManager = new SoundManager();
          this.ui = new UserInterface();
          this.presetManager = new PresetManager();
          this.timer = new Timer(() => this.onTimeComplete(),(minutes,seconds) => this.ui.updateTimerDisplay(minutes,seconds));
          this.currentSoundState = {};
          this.masterVolume = 100;
          this.inInitialized = false;
     }
     setupEventListeners(){
          document.addEventListener('click',async (event) => {
               if(event.target.closest('.play-btn')){
                    const soundId = event.target.closest('.play-btn').dataset.sound;
                    await this.toggleSound(soundId);
               }
               if(event.target.closest('.delete-preset')){
                    event.stopPropagation();
                    const presetId = event.target.closest('.delete-preset').dataset.preset;
                    this.deleteCustomPreset(presetId);
                    return;
               }
               if(event.target.closest('.preset-button')){
                    const presetKey = event.target.closest('.preset-button').dataset.preset;
                    await this.loadPreset(presetKey);
               }
               if(event.target.closest('.custom-preset-btn')){
                    const presetKey = event.target.closest('.custom-preset-btn').dataset.preset;
                    await this.loadPreset(presetKey,true);
               }
          });
          document.addEventListener('input',(event) => {
               if(event.target.classList.contains('volume-slider')){
                    const soundId = event.target.dataset.sound;
                    const volume = parseInt(event.target.value);
                    this.setSoundVolume(soundId,volume);
               }
          });
          const masterVolumeSlider = document.getElementById('masterVolumeSlider');
          if(masterVolumeSlider){
               masterVolumeSlider.addEventListener('input',(event) => {
                    const volume = parseInt(event.target.value);
                    this.setMasterVolume(volume);
               });
          }
          if(this.ui.playPauseAll){
               this.ui.playPauseAll.addEventListener('click',() => {
                    this.toggleAllSounds();
               });
          }
          if(this.ui.resetAll){
               this.ui.resetAll.addEventListener('click',() => {
                    this.resetAll();
               });
          }
          const savePreset = document.getElementById('savePreset');
          if(savePreset){
               savePreset.addEventListener('click',() => {
                    this.showSavePresetModal();
               });
          }
          const confirmSave = document.getElementById('confirmSave');
          if(confirmSave){
               confirmSave.addEventListener('click',() => {
                    this.saveCurrentPreset();
               });
          }
          const cancelSave = document.getElementById('cancelSave');
          if(cancelSave){
               cancelSave.addEventListener('click',() => {
                    this.ui.hideModal();
               });
          }
          if(this.ui.savePresetModal){
               this.ui.savePresetModal.addEventListener('click',(event) => {
                    if(event.target === this.ui.savePresetModal) this.ui.hideModal();
               });
          }
          const timerSelect = document.getElementById('timerSelect');
          if(timerSelect){
               timerSelect.addEventListener('change',(event) => {
                    const minutes = parseInt(event.target.value);
                    if(minutes > 0) this.timer.start(minutes);
                    else this.timer.stop();
               });
          }
          if(this.ui.themeToggle){
               this.ui.themeToggle.addEventListener('click',() => {
                    this.ui.toggleTheme();
               });
          }
     };
     loadAllSounds(){
          sounds.forEach((sound) => {
               const audioUrl = `audio/${sound.file}`;
               const success = this.soundManager.loadSound(sound.id,audioUrl);
               if(!success) console.warn(`Could Not Load Sound: ${sound.name} from ${audioUrl}`);
          });
     };
     async toggleSound(soundId){
          const audio = this.soundManager.audioElements.get(soundId);
          if(!audio){
               console.log(`Sound ${soundId} Not Found`);
               return false;
          }
          if(audio.paused){
               const card = document.querySelector(`[data-sound="${soundId}"]`);
               const volumeSlider = card.querySelector('.volume-slider');
               let volume = parseInt(volumeSlider.value);
               if(volume === 0){
                    volume = 50;
                    this.ui.updateVolumeDisplay(soundId,volume);
               }
               this.currentSoundState[soundId] = volume;
               this.soundManager.setVolume(soundId,volume);
               await this.soundManager.playSound(soundId);
               this.ui.updateSoundPlayButton(soundId,true);
          }else {
               this.soundManager.pauseSound(soundId);
               this.currentSoundState[soundId] = 0;
               this.ui.updateSoundPlayButton(soundId,false);
               this.currentSoundState[soundId] = 0;
          }
          this.updateMainPlayButtonState();
     };
     toggleAllSounds(){
          if(this.soundManager.isPlaying){
               this.soundManager.pauseAll();
               this.ui.updateMainPlayButton(false);
               sounds.forEach((sound) => {
                    this.ui.updateSoundPlayButton(sound.id,false);
               });
          }else {
               for(const [soundId,audio] of this.soundManager.audioElements){
                    const card = document.querySelector(`[data-sound=${soundId}]`);
                    const volumeSlider = card?.querySelector('.volume-slider');
                    if(volumeSlider){
                         let volume = parseInt(volumeSlider.value);
                         if(volume === 0){
                              volume = 50;
                              volumeSlider.value = 50;
                              this.ui.updateVolumeDisplay(soundId,50);
                         }
                         this.currentSoundState[soundId] = volume;
                         const effectiveVolume = (volume * this.masterVolume) / 100;
                         audio.volume = effectiveVolume / 100;
                         this.ui.updateSoundPlayButton(soundId,true);
                    }
               }
               this.soundManager.playAll();
               this.ui.updateMainPlayButton(true);
          }
     };
     applyMasterVolumeToAll(){
          for(const [soundId,audio] of this.soundManager.audioElements){
               if(!audio.paused){
                    const card = document.querySelector(`[data-sound="${soundId}"]`);
                    const volumeSlider = card?.querySelector('.volume-slider');
                    if(volumeSlider){
                         const individualVolume = parseInt(volumeSlider.value);
                         const effectiveVolume = (individualVolume * this.masterVolume) / 100;
                         audio.volume = effectiveVolume / 100;
                    }
               }
          }
     };
     updateMainPlayButtonState(){
          let anySoundsPlaying = false;
          for(const [soundId,audio] of this.soundManager.audioElements){
               if(!audio.paused){
                    anySoundsPlaying = true;
                    break;
               }
          }
          this.soundManager.isPlaying = anySoundsPlaying;
          this.ui.updateMainPlayButton(anySoundsPlaying);
     };
     setSoundVolume(soundId,volume){
          this.currentSoundState[soundId] = volume;
          const effectiveVolume = (volume * this.masterVolume) / 100;
          const audio = this.soundManager.audioElements.get(soundId);
          if(audio){
               audio.volume = effectiveVolume / 100;
          }
          this.ui.updateVolumeDisplay(soundId,volume);
          this.updateMainPlayButtonState();
     };
     setMasterVolume(volume){
          this.masterVolume = volume;
          const masterVolumeValue = document.getElementById('masterVolumeValue');
          if(masterVolumeValue){
               masterVolumeValue.textContent = `${volume}%`;
          }
          this.applyMasterVolumeToAll();
     };
     resetAll(){
          this.soundManager.stopAll();
          this.masterVolume = 100;
          this.timer.stop();
          if(this.ui.timerSelect){
               this.ui.timerSelect.value = '0';
          }
          this.ui.setActivePreset(null);
          sounds.forEach((sound) => {
               this.currentSoundState[sound.id] = 0;
          });
          this.ui.resetUserInterface();
     };
     loadPreset(presetKey,custom = false){
          let preset;
          if(custom){
               preset = this.presetManager.loadPreset(presetKey);
          }else {
               preset = defaultPresets[presetKey];
          }
          if(!preset){
               console.log(`Preset ${presetKey} Not Found`);
               return;
          }
          this.soundManager.stopAll();
          sounds.forEach((sound) => {
               this.currentSoundState[sound.id] = 0;
               this.ui.updateVolumeDisplay(sound.id,0);
               this.ui.updateSoundPlayButton(sound.id,false);
          });
          for(const [soundId,volume] of Object.entries(preset.sounds)){
               this.currentSoundState[soundId] = volume;
               this.ui.updateVolumeDisplay(soundId,volume);
               const effectiveVolume = (volume * this.masterVolume) / 100;
               const audio = this.soundManager.audioElements.get(soundId);
               if(audio){
                    audio.volume = effectiveVolume / 100;
                    audio.play();
                    this.ui.updateSoundPlayButton(soundId,true);
               }
          }
          this.soundManager.isPlaying = true;
          this.ui.updateMainPlayButton(true);
          if(presetKey){
               this.ui.setActivePreset(presetKey);
          }
     };
     showSavePresetModal(){
          const hasActiveSounds = Object.values(this.currentSoundState).some((value) => value > 0);
          if(!hasActiveSounds){
               alert('No Active Sounds for Preset');
               return;
          }
          this.ui.showModal();
     };
     saveCurrentPreset(){
          const presetName = document.getElementById('presetName');
          const name = presetName.value.trim();
          if(!name){
               alert('Please Enter a Preset Name');
               return;
          }
          if(this.presetManager.presetNameExists(name)){
               alert(`A Preset With Name ${name} Already Exists`);
               return;
          }
          const presetId = this.presetManager.savePreset(name,this.currentSoundState);
          this.ui.addCustomPreset(name,presetId);
          this.ui.hideModal();
     };
     loadCustomPresetsUserInterface(){
          const customPresets = this.presetManager.customPresets;
          for(const [presetId,preset] of Object.entries(customPresets)){
               this.ui.addCustomPreset(preset.name,presetId);
          }
     };
     deleteCustomPreset(presetId){
          if(this.presetManager.deletePreset(presetId)){
               this.ui.removeCustomPreset(presetId);
          }
     };
     onTimerComplete(){
          this.soundManager.pauseAll();
          this.ui.updateMainPlayButton(false);
          sounds.forEach((sound) => {
               this.ui.updateSoundPlayButton(sound.id,false);
          });
          const timerSelect = document.getElementById('timerSelect');
          if(timerSelect) timerSelect.value = '0';
          if(this.ui.timerDisplay){
               this.ui.timerDisplay.textContent = "";
               this.ui.timerDisplay.classList.add('hidden');
          }
     }
     init(){
          try {
               this.ui.init();
               this.ui.renderSoundCards(sounds);
               this.setupEventListeners();
               this.loadCustomPresetsUserInterface();
               this.loadAllSounds();
               sounds.forEach((sound) => {
                    this.currentSoundState[sound.id] = 0;
               });
               this.inInitialized = true;
          }catch(error){
               console.log('Failed to Initialize Application: ',error);
          }
     }
}
document.addEventListener('DOMContentLoaded',() => {
     const ambientMixer = new AmbientMixer();
     ambientMixer.init();
});