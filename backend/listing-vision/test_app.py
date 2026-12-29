import base64
import io
import json
import threading
import unittest
from http.client import HTTPConnection
from http.server import HTTPServer
from PIL import Image
from app import CATEGORIES, EXPECTED, classify, choose, decode_image, make_handler

def fixture():
    out = io.BytesIO()
    Image.new("RGB", (160, 160), "white").save(out, "PNG")
    return base64.b64encode(out.getvalue()).decode()

class Tests(unittest.TestCase):
    def test_all_categories_and_uncertainty(self):
        self.assertEqual(len(CATEGORIES), 17)
        img = decode_image("image/png", fixture())
        for category in CATEGORIES:
            self.assertEqual(classify(category, "", img, lambda _, prompts: [1/len(prompts)]*len(prompts))["subject"], "uncertain")
            result = classify(category, "", img, lambda _, prompts: [0.99]+[0.001]*(len(prompts)-1))
            self.assertEqual(result["subject"], "uncertain" if category in EXPECTED else "match")
        img.close()
    def test_decode_and_quality(self):
        with self.assertRaises(ValueError):
            decode_image("image/jpeg", fixture())
        with self.assertRaises(ValueError):
            decode_image("image/png", "fake")
        self.assertEqual(classify("cars", "BMW X5", Image.new("RGB", (50, 50)), lambda *_: self.fail("too small"))["issue"], "poor_quality")
    def test_model_comparison_and_uncertainty(self):
        img = Image.new("RGB", (160,160))
        calls = []
        def infer(_, prompts):
            calls.append(prompts)
            return [0.99]+[0.001]*(len(prompts)-1)
        self.assertEqual(classify("cars","BMW X5",img,infer)["subject"],"match")
        self.assertIn("BMW X5",calls[1][0])
        self.assertEqual(choose([0.51,0.49],["match","unrelated"])["subject"],"uncertain")
        self.assertEqual(choose([0.01,0.99],["match","unrelated"])["issue"],"unrelated")
    def test_private_http_contract(self):
        token="a"*32
        server=HTTPServer(("127.0.0.1",0),make_handler(token,lambda _, prompts: [1/len(prompts)]*len(prompts)))
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            def request(value, auth):
                c=HTTPConnection("127.0.0.1",server.server_port,timeout=3)
                c.request("POST","/classify",json.dumps(value),{"Content-Type":"application/json","Authorization":auth})
                r=c.getresponse();data=json.loads(r.read());c.close();return r.status,data
            data={"category":"cars","expected":"BMW","mime":"image/png","image_base64":fixture()}
            self.assertEqual(request(data,"Bearer wrong")[0],401)
            self.assertEqual(request({**data,"url":"https://external.example"},"Bearer "+token)[0],400)
            self.assertEqual(request(data,"Bearer "+token),(200,{"subject":"uncertain","issue":"uncertain"}))
        finally:
            server.shutdown();server.server_close();thread.join()

if __name__ == "__main__":
    unittest.main()
