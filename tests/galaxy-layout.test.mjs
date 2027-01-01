import test from 'node:test'
import assert from 'node:assert/strict'
import {flightLayout,flightPoint} from '../app/public/galaxy/layout.js'
import {W,H} from '../app/public/galaxy/rules.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`)

for(const solo of [true,false]){
  test(`16:9 ${solo?'solo':'multiplayer'} keeps a narrow panel and maps both input regions`,()=>{
    for(const [w,h] of [[1280,720],[1366,768],[1920,1080],[2560,1440],[3840,2160]]){
      const layout=flightLayout(w,h,solo)
      const {width,height,fieldWidth,band,bar}=layout
      assert.equal(layout.dock,true)
      assert.equal(width,w)
      assert.equal(height+band*2,h)
      assert.equal(band===0,solo)
      near(fieldWidth/width,solo?.75:.725)
      near(flightPoint(layout,fieldWidth,0).x,W)
      near(flightPoint(layout,width,height-bar).y,H)
      const ship=flightPoint(layout,fieldWidth*.75,height*.5)
      near(ship.x,W*.75)
      near(ship.y,H*.5)
      const pilot=flightPoint(layout,fieldWidth+(width-fieldWidth)*.5,(height-bar)*.5)
      near(pilot.x,(640+W)/2)
      near(pilot.y,H*.5)
    }
  })
}

test('narrow windows retain the native pixel grid and keep the toolbar above the game',()=>{
  const layout=flightLayout(390,844,false)
  assert.equal(layout.dock,false)
  near(layout.width/layout.height,640/H)
  near(layout.fieldWidth,390*W/640)
})
