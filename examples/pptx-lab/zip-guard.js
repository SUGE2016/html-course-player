// Validate the allocation inputs consumed by the pinned ZIP decoder before it runs.
(() => {
  function inspect(input, {maxBytes=256*1024*1024,maxEntries=12000,maxInputBytes=64*1024*1024}={}) {
    const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
    const fail=message=>{throw new Error('PPTX ZIP 校验失败：'+message);};
    if(bytes.length<22 || bytes.length>maxInputBytes)fail('文件长度超出限制。');
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const u16=offset=>view.getUint16(offset,true),u32=offset=>view.getUint32(offset,true);
    let end=bytes.length-22;
    while(end>=Math.max(0,bytes.length-65558) && u32(end)!==0x06054b50)end--;
    if(end<0 || end<bytes.length-65558 || u32(end)!==0x06054b50 || end+22+u16(end+20)!==bytes.length)fail('目录结尾无效。');
    const count=u16(end+10),size=u32(end+12),start=u32(end+16);
    if(u16(end+4)||u16(end+6)||u16(end+8)!==count)fail('不支持分卷文件。');
    if(count===65535||size===0xffffffff||start===0xffffffff)fail('不支持 ZIP64 文件，请另存为普通 PPTX。');
    if(!count||count>maxEntries||start+size!==end)fail('目录长度或条目数异常。');
    let at=start,total=0;const ranges=[],names=new Set();
    for(let i=0;i<count;i++) {
      if(at+46>end||u32(at)!==0x02014b50)fail('目录条目不完整。');
      const flags=u16(at+8),method=u16(at+10),crc=u32(at+16),packed=u32(at+20),unpacked=u32(at+24);
      const nameLength=u16(at+28),extraLength=u16(at+30),commentLength=u16(at+32),local=u32(at+42);
      const next=at+46+nameLength+extraLength+commentLength;
      if(!nameLength||next>end||u16(at+34))fail('目录条目范围异常。');
      if(packed===0xffffffff||unpacked===0xffffffff||local===0xffffffff)fail('不支持 ZIP64 条目。');
      if(flags&0x41||![0,8].includes(method))fail('不支持加密或此压缩格式。');
      if(method===0 && packed!==unpacked)fail('未压缩条目的长度不一致。');
      total+=unpacked;
      // STORED copies packed bytes; DEFLATE receives a fixed unpacked-size buffer.
      if(total>maxBytes)fail('解压数据超过上限。');
      if(local+30>start||u32(local)!==0x04034b50)fail('本地文件头无效。');
      const localNameLength=u16(local+26),localExtraLength=u16(local+28);
      const data=local+30+localNameLength+localExtraLength,dataEnd=data+packed;
      if(dataEnd>start||localNameLength!==nameLength||u16(local+6)!==flags||u16(local+8)!==method)fail('本地文件头与目录不一致。');
      let name='';
      for(let n=0;n<nameLength;n++) {
        const byte=bytes[at+46+n];
        if(byte!==bytes[local+30+n])fail('条目名称不一致。');
        name+=String.fromCharCode(byte);
      }
      if(names.has(name))fail('存在重复条目。');names.add(name);
      let rangeEnd=dataEnd;
      if(flags&8) {
        // Streaming ZIP writers store sizes in a trailing data descriptor.
        let descriptor=dataEnd;
        const matches=offset=>offset+12<=start&&u32(offset)===crc&&u32(offset+4)===packed&&u32(offset+8)===unpacked;
        if(!matches(descriptor)) {
          if(descriptor+4>start||u32(descriptor)!==0x08074b50||!matches(descriptor+4))fail('数据描述符不一致。');
          descriptor+=4;
        }
        rangeEnd=descriptor+12;
      } else if(u32(local+14)!==crc||u32(local+18)!==packed||u32(local+22)!==unpacked)fail('本地长度与目录不一致。');
      ranges.push({start:local,end:rangeEnd});at=next;
    }
    if(at!==end)fail('目录长度不一致。');
    ranges.sort((a,b)=>a.start-b.start);
    for(let i=1;i<ranges.length;i++)if(ranges[i].start<ranges[i-1].end)fail('文件数据区间重叠或重复引用。');
    return {entries:count,bytes:total};
  }
  globalThis.PptxZipGuard={inspect};
})();
