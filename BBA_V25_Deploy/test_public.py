import io,json,unittest
from unittest.mock import patch
import ai_server as ai
import public_app as p
class PublicTests(unittest.TestCase):
 def setUp(self):
  p.MINUTE.clear();p.DAY.clear()
  self.data={'question':'من مطور المشروع وش طموحه؟','language':'ar','history':[],'telemetry':{'current':[42,54,38],'samples':[],'recording':True}}
 def call(self,path='/api/chat',origin='https://demo.example',method='POST',data=None):
  b=json.dumps(self.data if data is None else data).encode();status=[]
  env={'REQUEST_METHOD':method,'PATH_INFO':path,'HTTP_HOST':'demo.example','HTTP_ORIGIN':origin,'HTTP_SEC_FETCH_SITE':'same-origin','CONTENT_TYPE':'application/json','CONTENT_LENGTH':str(len(b)),'wsgi.input':io.BytesIO(b)}
  with patch.dict('os.environ',{'RENDER_EXTERNAL_URL':'https://demo.example'}): out=b''.join(p.application(env,lambda s,h:status.append(s)))
  return status[0],out
 def test_founder(self):
  with patch.object(ai,'TOKEN','test'),patch.object(ai,'scope_allowed',return_value='FOUNDER'),patch.object(ai,'model_answer') as m:
   s,b=self.call();self.assertEqual(s,'200 OK');self.assertIn('مؤيد احمد المحمادي',json.loads(b)['answer']);m.assert_not_called()
 def test_deny(self):
  with patch.object(ai,'TOKEN','test'),patch.object(ai,'scope_allowed',return_value='DENY'),patch.object(ai,'model_answer') as m:
   self.assertEqual(json.loads(self.call()[1])['scope'],'denied');m.assert_not_called()
 def test_origin(self):self.assertTrue(self.call(origin='https://evil.example')[0].startswith('403'))
 def test_hidden(self):self.assertTrue(self.call('/ai_server.py',method='GET')[0].startswith('404'))
 def test_home(self):self.assertTrue(self.call('/',method='GET')[0].startswith('200'))
 def test_schema(self):self.assertTrue(self.call(data={'question':'x'})[0].startswith('400'))
 def test_limit(self):
  with patch.object(ai,'TOKEN','test'),patch.object(ai,'scoped_answer',return_value={'answer':'ok'}):
   for _ in range(8):self.assertTrue(self.call()[0].startswith('200'))
   self.assertTrue(self.call()[0].startswith('429'))
 def test_no_key(self):
  with patch.object(ai,'TOKEN',''):self.assertTrue(self.call()[0].startswith('503'))
if __name__=='__main__':unittest.main()
