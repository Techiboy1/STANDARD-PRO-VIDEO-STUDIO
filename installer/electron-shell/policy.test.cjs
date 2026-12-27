'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const p = require('./policy.cjs');
const origin = 'http://127.0.0.1:52784';
test('exact launcher loopback address and isolated request policy', () => {
  assert.equal(p.studioOrigin(origin), origin);
  for (const value of ['https://127.0.0.1:52784','http://localhost:52784',
    'http://127.0.0.1:52784/evil','http://127.0.0.1:52784?bad=1',
    'http://127.0.0.1:80','http://127.0.0.1:99999','http://127.0.0.1:52784@evil.example'])
    assert.throws(() => p.studioOrigin(value));
  assert.equal(p.permittedRequest(origin+'/api/projects', origin), true);
  assert.equal(p.permittedRequest('blob:null/qa', origin), true);
  for (const value of ['http://127.0.0.1:52785','https://github.com/','file:///C:/test','blob:https://evil.example/abc'])
    assert.equal(p.permittedRequest(value, origin), false);
  assert.equal(p.permittedNavigation('about:srcdoc',origin,false),true);
  assert.equal(p.permittedNavigation('about:srcdoc',origin,true),false);
  assert.equal(p.permittedNavigation('file:///C:/test',origin,false),false);
});
test('clipboard is main-frame and exact origin only', () => {
  assert.equal(p.permittedClipboard('clipboard-read',origin,true,origin),true);
  assert.equal(p.permittedClipboard('clipboard-sanitized-write',origin,true,origin),true);
  for(const [permission,url,main] of [['clipboard-read',origin,false],['clipboard-read','https://evil.example',true],['media',origin,true],['geolocation',origin,true]])
    assert.equal(p.permittedClipboard(permission,url,main,origin),false);
});
test('official update release links and no arbitrary external protocols', () => {
  assert.equal(p.officialUpdateLink('https://github.com/Techiboy1/STANDARD-PRO-VIDEO-STUDIO/releases/tag/v1.0.8'),true);
  for(const url of ['http://github.com/Techiboy1/STANDARD-PRO-VIDEO-STUDIO/releases/tag/v1.0.8',
    'https://github.com.evil.example/Techiboy1/STANDARD-PRO-VIDEO-STUDIO/releases/tag/v1.0.8',
    'https://github.com/Techiboy1/STANDARD-PRO-VIDEO-STUDIO/releases/tag/v1.0.8?x=1',
    'https://github.com/other/repo/releases/tag/v1.0.8','file:///C:/Windows'])
    assert.equal(p.officialUpdateLink(url),false);
});
test('only Studio local MP4 and known generated Blender blobs may download', () => {
  const mp4={url:origin+'/output/test.mp4?download=1',chain:[origin+'/output/test.mp4?download=1'],filename:'test.mp4',mime:'video/mp4',initiator:origin,mainFrame:true};
  assert.equal(p.permittedDownload(mp4,origin),true);
  for(const patch of [{filename:'../test.mp4'},{filename:'test.exe'},{initiator:'https://evil.example'},
    {mainFrame:false},{chain:[mp4.url,'https://evil.example/test.mp4']},{url:origin+'/api/license/status'},
    {url:origin+'/output/%2e%2e%2ftest.mp4'},{url:origin+'/output/CON.mp4',filename:'CON.mp4'}])
    assert.equal(p.permittedDownload({...mp4,...patch},origin),false);
  const blob={url:'blob:'+origin+'/abc',chain:['blob:'+origin+'/abc'],filename:'blender-shot.png',mime:'image/png',initiator:origin,mainFrame:true};
  assert.equal(p.permittedDownload(blob,origin),true);
  assert.equal(p.permittedDownload({...blob,filename:'other.png'},origin),false);
  assert.equal(p.permittedDownload({...blob,mainFrame:false},origin),false);
});

test('noreferrer official release link uses exact trusted top origin and native confirmation branch', () => {
  const release='https://github.com/Techiboy1/STANDARD-PRO-VIDEO-STUDIO/releases/tag/v1.0.8';
  assert.equal(p.permittedOfficialPopup(release,'',origin,origin),true);
  assert.equal(p.permittedOfficialPopup(release,origin,origin,origin),true);
  assert.equal(p.permittedOfficialPopup(release,'https://evil.example',origin,origin),false);
  assert.equal(p.permittedOfficialPopup(release,'','https://evil.example',origin),false);
  assert.equal(p.permittedOfficialPopup('https://example.com','',origin,origin),false);
});