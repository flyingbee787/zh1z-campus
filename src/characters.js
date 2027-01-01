// Character switching and Niulai model by flyingbee787, zh1z-campus PR #3 (ab022355).
import * as T from 'three';
import {sharedMount} from './ride.js';
import config from './characters.json';
import {createFrog} from './frog.js';
import {createNiulai} from './niulai.js';
import {isUniformTexture} from './uniform.js';

const models={frog:createFrog,niulai:createNiulai};
export const defaultCharacter=config.default;
export const characterOptions=new Map(Object.entries(config.choices));
export const characterId=id=>characterOptions.has(id)?id:defaultCharacter;

export function createCharacter(id,compact=false){
 return models[characterId(id)](compact)
}

export function disposeAppearance(root){
 const geometries=new Set(),materials=new Set(),skeletons=new Set();
 root.traverse(node=>{
    if(!sharedMount(node)){
       if(node.isMesh||node.isPoints)geometries.add(node.geometry);
       if(node.material)materials.add(node.material)
    }
    if(node.skeleton)skeletons.add(node.skeleton)
 });
 for(const geometry of geometries)geometry.dispose();
 for(const material of materials){
    if(!isUniformTexture(material.map))material.map?.dispose();
    material.dispose()
 }
 for(const skeleton of skeletons)skeleton.dispose()
}

export function createAvatar(compact=false,initial=defaultCharacter){
 const root=new T.Group();
 let selected=characterId(initial),model=createCharacter(selected,compact),night=false;
 // The seasonal hat belongs to the scene, not to a disposable costume.
 const hatMount=compact?null:new T.Group();
 function attach(){
    root.add(model.root);
    if(hatMount){
       hatMount.name='HatMount';
       model.crown.add(hatMount)
    }
 }
 attach();
 return {root,
    get character(){return selected},
    setAppearance(id,color,kit){
       id=characterId(id);
       if(id!==selected){
          const previous=model.root;
          model=createCharacter(id,compact);
          selected=id;
          model.light(night);
          root.remove(previous);attach();disposeAppearance(previous)
       }
       model.tint(color,kit)
    },
    pose(...args){model.pose(...args)},
    light(value){night=value;model.light(value)}
 }
}
